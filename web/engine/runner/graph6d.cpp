// Distributed under the Boost Software License, Version 1.0.
#include <irritator/archiver.hpp>
#include <irritator/global.hpp>
#include <irritator/simulation-player.hpp>

#include <rapidjson/ostreamwrapper.h>
#include <rapidjson/writer.h>

#include <algorithm>
#include <chrono>
#include <cmath>
#include <iostream>
#include <iterator>
#include <limits>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <vector>

namespace {
using clock_type = std::chrono::steady_clock;
constexpr double observation_step = 0.01;
constexpr int samples_per_day = 10;
constexpr double alignment_epsilon = 1e-6;
constexpr std::string_view cells[] = {
    "C0", "C1", "C2", "C3", "C4", "C5", "C6", "C7"
};
constexpr std::string_view edges[] = {
    "E0_1", "E0_2", "E0_3", "E1_3", "E1_4", "E2_3", "E2_5",
    "E3_4", "E3_5", "E3_6", "E4_7", "E5_6", "E6_7"
};
constexpr std::string_view cell_outputs[] = {
    "B", "density", "K", "degree", "growth", "diffusion", "derivative"
};
constexpr std::string_view edge_outputs[] = { "flux", "reverse" };

template<class Result>
void require_native(const Result& result, const char* stage)
{
    if (result.has_error())
        throw std::runtime_error(std::string(stage) + " (" +
                                 std::to_string(irt::ordinal(result.error().cat())) +
                                 ":" + std::to_string(result.error().value()) + ")");
}

struct series {
    std::string path;
    irt::variable_observer::sub_id subscription;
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
    explicit grid_sink(int intervals) : m_intervals(intervals) {}

    void add(irt::project& project, irt::variable_observer& group,
             std::string_view instance, std::string_view output)
    {
        const auto path = std::string("root/") + std::string(instance) + "/" + std::string(output);
        irt::unique_id_path model_path;
        model_path.emplace_back("root");
        model_path.emplace_back(instance);
        model_path.emplace_back(output);
        const auto target = project.get_model_path(model_path);
        if (!target)
            throw std::runtime_error("Missing native model " + path);

        const auto subscription = group.push_back(target->first, target->second);
        if (!group.exists(subscription))
            throw std::runtime_error("Could not subscribe to " + path);

        channels.push_back({ path, subscription, std::vector<double>(
            static_cast<std::size_t>(m_intervals) + 1, std::numeric_limits<double>::quiet_NaN()) });
    }

    void bind(const irt::variable_observer& group)
    {
        for (auto& channel : channels) {
            const auto id = group.subs.get<irt::observer_id>(channel.subscription);
            if (!irt::is_defined(id) || !m_channels.emplace(id, &channel).second)
                throw std::runtime_error("Invalid native observer for " + channel.path);
        }
    }

    irt::status consume(const irt::observation_batch& batch) noexcept override
    {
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
        return irt::success();
    }

    void rewind(const irt::simulation&) noexcept override
    {
        for (auto& channel : channels) {
            std::fill(channel.values.begin(), channel.values.end(), std::numeric_limits<double>::quiet_NaN());
            channel.last_value = std::numeric_limits<double>::quiet_NaN();
            channel.last_raw_time = -std::numeric_limits<double>::infinity();
            channel.next_index = 0;
        }
    }

    std::vector<series> channels;

private:
    int m_intervals;
    std::unordered_map<irt::observer_id, series*> m_channels;
};
} // namespace

int run_graph6d(std::string_view scenario)
{
    if (scenario != "pure" && scenario != "logistic")
        throw std::invalid_argument("Unknown native 6D scenario");

    const auto start = clock_type::now();
    const bool pure = scenario == "pure";
    const auto filename = pure ? "WeightedPure.pirt" : "Weighted.pirt";
    const int end_day = pure ? 1000 : 300;
    const int intervals = end_day * samples_per_day;
    const auto executable = irt::get_executable_directory();
    require_native(executable, "Locate native runner");
    const auto directory = executable->to_std_path().parent_path().generic_u8string();
    irt::path assets(std::string_view(reinterpret_cast<const char*>(directory.data()), directory.size()));
    assets /= "graph6d";
    auto registry = assets;
    registry /= "components";
    auto project_path = assets;
    project_path /= filename;

    irt::journal_scope journal;
    irt::modeling modeling;
    irt::project project;
    modeling.files.write([&](auto& files) {
        auto& directory = files.registred_paths.alloc();
        directory.name = "user";
        directory.path = registry;
        files.recorded_paths.emplace_back(files.registred_paths.get_id(directory));
    });
    require_native(modeling.fill_components(), "Load native registry");

    auto file = irt::file::open(project_path, irt::file_mode(irt::file_open_options::read));
    require_native(file, "Open native project");
    require_native(modeling.ids.read([&](const auto& ids, auto) {
        return modeling.files.read([&](const auto& files, auto) {
            return irt::load_project(project, files, ids, *file, project_path.sv());
        });
    }), "Load native project");
    if (project.sim.limits.begin() != 0 || project.sim.limits.end() != end_day)
        throw std::runtime_error("Unexpected native project horizon");

    grid_sink sink(intervals);
    if (!project.variable_observers.can_alloc(1) && !project.variable_observers.grow<3, 2>(1))
        throw std::runtime_error("Could not allocate native observation group");
    auto& group = project.variable_observers.alloc();
    group.name = "6D";
    group.timestep = { 1, 100 };
    for (const auto cell : cells)
        for (const auto output : cell_outputs)
            sink.add(project, group, cell, output);
    for (const auto edge : edges)
        for (const auto output : edge_outputs)
            sink.add(project, group, edge, output);

    require_native(project.simulation_init(modeling), "Initialize native project");
    sink.bind(group);
    irt::simulation_player player(project.sim);
    player.set_observation_sink(&sink);
    require_native(player.keep_history(false), "Configure native simulation player");
    const auto simulation_start = clock_type::now();
    require_native(player.start(), "Start native simulation player");
    while (!player.finished())
        require_native(player.advance(std::chrono::milliseconds(100)), "Advance native simulation player");
    const auto simulation_end = clock_type::now();

    for (auto& channel : sink.channels) {
        if (std::abs(channel.last_raw_time - end_day) > alignment_epsilon)
            throw std::runtime_error("Missing native observation endpoint for " + channel.path);
        channel.fill_before(end_day + 2 * alignment_epsilon);
        for (const auto value : channel.values)
            if (!std::isfinite(value))
                throw std::runtime_error("Incomplete native observation grid for " + channel.path);
    }

    rapidjson::OStreamWrapper stream(std::cout);
    rapidjson::Writer<rapidjson::OStreamWrapper> writer(stream);
    writer.StartObject();
    writer.Key("schemaVersion"); writer.Int(1);
    writer.Key("experimentId"); writer.String("6D");
    writer.Key("status"); writer.String("completed");
    writer.Key("source"); writer.String("irritator-native");
    writer.Key("solver"); writer.String("QSS3");
    writer.Key("engineVersion"); writer.String(IRRITATOR_RUNNER_ENGINE_VERSION);
    writer.Key("scenario"); writer.String(scenario.data(), static_cast<rapidjson::SizeType>(scenario.size()));
    writer.Key("project"); writer.String(filename);
    writer.Key("beginDay"); writer.Int(0);
    writer.Key("endDay"); writer.Int(end_day);
    writer.Key("observationStepDay"); writer.Double(observation_step);
    writer.Key("sampleStepDay"); writer.Double(1.0 / samples_per_day);
    writer.Key("frameCount"); writer.Int(intervals + 1);
    writer.Key("nativeModelCount"); writer.Int(project.sim.models.ssize());
    writer.Key("steps"); writer.Uint64(player.step());
    writer.Key("simulationMs"); writer.Double(std::chrono::duration<double, std::milli>(simulation_end - simulation_start).count());
    writer.Key("prepareMs"); writer.Double(std::chrono::duration<double, std::milli>(simulation_start - start).count());
    writer.Key("observations");
    writer.StartObject();
    for (const auto& channel : sink.channels) {
        writer.Key(channel.path.c_str());
        writer.StartArray();
        for (const auto value : channel.values)
            writer.Double(value);
        writer.EndArray();
    }
    writer.EndObject();
    writer.EndObject();
    return std::cout ? 0 : 3;
}
