// Distributed under the Boost Software License, Version 1.0.
#pragma once

#include <irritator/archiver.hpp>
#include <irritator/global.hpp>
#include <irritator/simulation-player.hpp>

#include "graph6d-config.hpp"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <filesystem>
#include <limits>
#include <stdexcept>
#include <string>
#include <type_traits>
#include <unordered_map>
#include <vector>

namespace graph_native {
using graph6d::run_error;
using clock_type = std::chrono::steady_clock;
inline constexpr double observation_step = 0.01;
inline constexpr double alignment_epsilon = 1e-6;
inline constexpr std::string_view gain_variant = "graph-6d-gain-observation";

struct output_paths {
    std::string_view logical;
    std::string_view gain_source = logical;
};
constexpr output_paths cell_outputs[] = {
    { "B" }, { "density" }, { "K" }, { "degree" },
    { "growth", "obs_growth" }, { "diffusion" }, { "derivative", "obs_derivative" }
};
constexpr output_paths edge_outputs[] = { { "flux", "obs_flux" }, { "reverse" } };
template<class Result>
void require_native(const Result& result, const char* code, const char* stage)
{
    if (result.has_error())
        throw run_error(code, stage, irt::ordinal(result.error().cat()), result.error().value());
}

inline std::string series_path(std::string_view instance, std::string_view atom)
{
    return std::string("root/") + std::string(instance) + "/" + std::string(atom);
}

inline auto resolve_model(const irt::project& project, std::string_view instance, std::string_view atom)
{
    irt::unique_id_path path;
    path.emplace_back("root");
    path.emplace_back(instance);
    path.emplace_back(atom);
    const auto target = project.get_model_path(path);
    if (!target)
        throw run_error("INITIALIZATION_ERROR", "Missing native model " + series_path(instance, atom));
    return *target;
}

inline irt::parameter& instance_parameter(irt::project& project, std::string_view instance,
                                   std::string_view atom)
{
    const auto [tree, model] = resolve_model(project, instance, atom);
    const auto id = project.get_parameter(tree, model);
    if (!irt::is_defined(id))
        throw run_error("INITIALIZATION_ERROR", "Missing instance parameter " + series_path(instance, atom));
    return project.parameters.get<irt::parameter>(id);
}

inline const irt::model& checked_model(const irt::project& project, std::string_view instance,
                               std::string_view atom, irt::dynamics_type type)
{
    const auto& model = project.sim.models.get(resolve_model(project, instance, atom).second);
    if (model.type != type)
        throw run_error("INITIALIZATION_ERROR", "Unexpected type at " + series_path(instance, atom));
    return model;
}

inline void verify_terminal_gain(const irt::project& project, std::string_view instance,
                          const output_paths& output)
{
    const auto& gain_model = checked_model(project, instance, output.gain_source, irt::dynamics_type::qss3_gain);
    const auto& gain = irt::get_dyn<irt::qss3_gain>(gain_model);
    const auto& source = project.sim.models.get(resolve_model(project, instance, output.logical).second);
    int inputs = 0;
    irt::dispatch(source, [&](const auto& dyn) {
        if constexpr (irt::has_output_port<std::remove_cvref_t<decltype(dyn)>>) {
            project.sim.for_each(dyn.y[0], [&](const auto& destination, int port) noexcept {
                if (&destination == &gain_model && port == 0)
                    ++inputs;
            });
        }
    });
    bool has_destination = false;
    project.sim.for_each(gain.y[0], [&](const auto&, int) noexcept { has_destination = true; });
    if (gain.k != 1.0 || inputs != 1 || has_destination)
        throw run_error("INITIALIZATION_ERROR", "Invalid terminal gain " + series_path(instance, output.gain_source));
}

struct series {
    std::string logical_path;
    std::string native_path;
    irt::variable_observer::sub_id subscription;
    int samples_per_day;
    std::vector<double> values;
    double last_value = std::numeric_limits<double>::quiet_NaN();
    double last_raw_time = -std::numeric_limits<double>::infinity();
    int next_index = 0;

    void fill_before(double time) noexcept
    {
        while (std::isfinite(last_value) && next_index < std::ssize(values) &&
               static_cast<double>(next_index) / samples_per_day < time - alignment_epsilon) {
            values[static_cast<std::size_t>(next_index)] = last_value;
            ++next_index;
        }
    }

    void receive(const irt::resampled_sample& point) noexcept
    {
        // The native resampler omits consecutive points with identical values.
        // Recover those grid entries from the preceding native value.
        fill_before(point.t);
        last_value = point.value;
        const auto index = std::lround(point.t * samples_per_day);
        if (index >= 0 && index < std::ssize(values) &&
            std::abs(point.t - static_cast<double>(index) / samples_per_day) <= alignment_epsilon) {
            // Keep the last emitted value when several points align at one time.
            values[static_cast<std::size_t>(index)] = point.value;
            next_index = std::max(next_index, static_cast<int>(index) + 1);
        }
    }
};

class grid_sink final : public irt::observation_sink
{
public:
    static constexpr std::size_t max_raw = 8'000'000;
    static constexpr std::size_t max_publications = 12'000'000;
    enum class budget { available, raw, publications, both };

    grid_sink(int intervals, int samples_per_day, bool measure = false)
      : m_intervals(intervals), m_samples_per_day(samples_per_day), m_measure(measure)
    {}

    void add(irt::project& project, irt::variable_observer& group,
             std::string_view instance, output_paths output, bool use_gain)
    {
        const auto atom = use_gain ? output.gain_source : output.logical;
        const auto path = series_path(instance, atom);
        const auto [tree, model] = resolve_model(project, instance, atom);
        const auto subscription = use_gain ? group.find(tree, model) : group.push_back(tree, model);
        if (!group.exists(subscription))
            throw run_error("INITIALIZATION_ERROR", "Could not subscribe to " + path);

        channels.push_back({ series_path(instance, output.logical), path, subscription, m_samples_per_day, std::vector<double>(
            static_cast<std::size_t>(m_intervals) + 1, std::numeric_limits<double>::quiet_NaN()) });
    }

    void bind(const irt::variable_observer& group)
    {
        for (auto& channel : channels) {
            const auto id = group.subs.get<irt::observer_id>(channel.subscription);
            if (!irt::is_defined(id) || !m_channels.emplace(id, &channel).second)
                throw run_error("INITIALIZATION_ERROR", "Invalid native observer for " + channel.native_path);
        }
    }

    irt::status consume(const irt::observation_batch& batch) noexcept override
    {
        const auto start = m_measure ? clock_type::now() : clock_type::time_point{};
        if (m_measure) {
            raw_count += batch.raws.size();
            publication_count += batch.points.size();
            if (exceeded_budget() != budget::available) {
                return irt::make_error(irt::simulation_errc::range_error);
            }
        }
        const auto channel = m_channels.find(batch.id);
        if (channel == m_channels.end())
            return irt::make_error(irt::simulation_errc::range_error);

        auto& current = *channel->second;
        if (!batch.raws.empty())
            current.last_raw_time = batch.raws.back().t;
        for (const auto& point : batch.points) {
            if (!std::isfinite(point.t) || !std::isfinite(point.value))
                return irt::make_error(irt::simulation_errc::range_error);
            current.receive(point);
        }
        if (m_measure)
            collection_time += clock_type::now() - start;
        return irt::success();
    }

    void rewind(const irt::simulation&) noexcept override
    {
        raw_count = publication_count = 0;
        collection_time = {};
        for (auto& channel : channels) {
            std::fill(channel.values.begin(), channel.values.end(), std::numeric_limits<double>::quiet_NaN());
            channel.last_value = std::numeric_limits<double>::quiet_NaN();
            channel.last_raw_time = -std::numeric_limits<double>::infinity();
            channel.next_index = 0;
        }
    }

    std::vector<series> channels;
    std::size_t raw_count = 0;
    std::size_t publication_count = 0;
    clock_type::duration collection_time{};

    budget exceeded_budget() const noexcept
    {
        if (raw_count > max_raw)
            return publication_count > max_publications ? budget::both : budget::raw;
        return publication_count > max_publications ? budget::publications : budget::available;
    }

private:
    int m_intervals;
    int m_samples_per_day;
    bool m_measure;
    std::unordered_map<irt::observer_id, series*> m_channels;
};

inline void finish_grid(grid_sink& sink, int end_day)
{
    for (auto& channel : sink.channels) {
        if (std::abs(channel.last_raw_time - end_day) > alignment_epsilon)
            throw run_error("OBSERVATION_ERROR", "Missing native observation endpoint for " + channel.native_path);
        channel.fill_before(end_day + 2 * alignment_epsilon);
        for (const auto value : channel.values)
            if (!std::isfinite(value))
                throw run_error("OBSERVATION_ERROR", "Incomplete native observation grid for " + channel.native_path);
    }
}

inline void write_grid(graph6d::json_writer& writer, const grid_sink& sink)
{
    writer.Key("observations");
    writer.StartObject();
    for (const auto& channel : sink.channels) {
        writer.Key(channel.logical_path.c_str());
        writer.StartArray();
        for (const auto value : channel.values)
            writer.Double(value);
        writer.EndArray();
    }
    writer.EndObject();
    writer.Key("observationSources");
    writer.StartObject();
    for (const auto& channel : sink.channels) {
        writer.Key(channel.logical_path.c_str());
        writer.String(channel.native_path.c_str());
    }
    writer.EndObject();
}

inline irt::path find_assets(bool use_gain)
{
    const auto executable = irt::get_executable_directory();
    require_native(executable, "NATIVE_PROJECT_LOAD_ERROR", "Locate native runner");
    const auto directory = executable->to_std_path().parent_path().generic_u8string();
    irt::path assets(std::string_view(reinterpret_cast<const char*>(directory.data()), directory.size()));
    assets /= "graph6d";
    if (use_gain)
        assets /= gain_variant;
    return assets;
}

inline void load_registry(irt::modeling& modeling, irt::path registry)
{
    registry /= "components";
    std::error_code registry_error;
    if (!std::filesystem::is_directory(registry.to_std_path(), registry_error))
        throw run_error("NATIVE_PROJECT_NOT_FOUND", "Native component registry is unavailable");
    modeling.files.write([&](auto& files) {
        auto& directory = files.registred_paths.alloc();
        directory.name = "user";
        directory.path = registry;
        files.recorded_paths.emplace_back(files.registred_paths.get_id(directory));
    });
    require_native(modeling.fill_components(), "NATIVE_PROJECT_LOAD_ERROR", "Load native registry");

}
} // namespace graph_native
