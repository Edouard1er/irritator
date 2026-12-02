// Distributed under the Boost Software License, Version 1.0.
#include <irritator/archiver.hpp>
#include <irritator/global.hpp>
#include <irritator/simulation-player.hpp>

#include "graph6d-config.hpp"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <filesystem>
#include <iostream>
#include <iterator>
#include <limits>
#include <stdexcept>
#include <string>
#include <type_traits>
#include <unordered_map>
#include <vector>

namespace {
using namespace graph6d;
using clock_type = std::chrono::steady_clock;
constexpr double observation_step = 0.01;
constexpr int historical_samples_per_day = 10;
constexpr std::size_t max_series = 82;
constexpr double alignment_epsilon = 1e-6;
constexpr std::string_view gain_variant = "graph-6d-gain-observation";
constexpr std::string_view division_variant = "graph-density-weighted";
struct output_paths {
    std::string_view logical;
    std::string_view gain_source = logical;
};
constexpr output_paths cell_outputs[] = {
    { "B" }, { "density" }, { "K" }, { "degree" },
    { "growth", "obs_growth" }, { "diffusion" }, { "derivative", "obs_derivative" }
};
constexpr output_paths edge_outputs[] = { { "flux", "obs_flux" }, { "reverse" } };
static_assert(std::size(cells) * std::size(cell_outputs) +
              std::size(edges) * std::size(edge_outputs) == max_series);

template<class Result>
void require_native(const Result& result, const char* code, const char* stage)
{
    if (result.has_error())
        throw run_error(code, stage, irt::ordinal(result.error().cat()), result.error().value());
}

std::string series_path(std::string_view instance, std::string_view atom)
{
    return std::string("root/") + std::string(instance) + "/" + std::string(atom);
}

auto resolve_model(const irt::project& project, std::string_view instance, std::string_view atom)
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

irt::parameter& instance_parameter(irt::project& project, std::string_view instance,
                                   std::string_view atom)
{
    const auto [tree, model] = resolve_model(project, instance, atom);
    const auto id = project.get_parameter(tree, model);
    if (!irt::is_defined(id))
        throw run_error("INITIALIZATION_ERROR", "Missing instance parameter " + series_path(instance, atom));
    return project.parameters.get<irt::parameter>(id);
}

void apply_configuration(irt::project& project, const graph_configuration& config)
{
    const auto set_constant = [&](std::string_view id, std::string_view atom, double value) {
        instance_parameter(project, id, atom).reals[irt::constant_tag::value] = value;
    };
    for (std::size_t i = 0; i < std::size(cells); ++i) {
        const auto id = cells[i];
        const auto& cell = config.populations[i];
        auto& biomass = instance_parameter(project, id, "B").reals;
        biomass[irt::qss_integrator_tag::X] = cell.biomass;
        biomass[irt::qss_integrator_tag::dQ] = config.quantum;
        set_constant(id, "A", cell.area);
        set_constant(id, "r", cell.growth);
        set_constant(id, "kappa", cell.kappa);
    }
    for (std::size_t i = 0; i < std::size(edges); ++i)
        set_constant(edges[i], "G", config.conductances[i]);
    project.sim.limits.set_bound(0, config.end_day);
}

void prepare_density_gains(irt::project& project)
{
    for (const auto cell : cells) {
        const auto area = instance_parameter(project, cell, "A").reals[irt::constant_tag::value];
        if (!std::isfinite(area) || area <= 0.0 || !std::isfinite(1.0 / area))
            throw run_error("INITIALIZATION_ERROR", "Invalid surface at " + series_path(cell, "A"));
        // The PIRT also stores k so it can run directly in the GUI and CLI.
        // In the Web runner, A is the sole source of truth before native init.
        instance_parameter(project, cell, "density").reals[irt::qss_gain_tag::k] = 1.0 / area;
    }
}

const irt::model& checked_model(const irt::project& project, std::string_view instance,
                               std::string_view atom, irt::dynamics_type type)
{
    const auto& model = project.sim.models.get(resolve_model(project, instance, atom).second);
    if (model.type != type)
        throw run_error("INITIALIZATION_ERROR", "Unexpected type at " + series_path(instance, atom));
    return model;
}

void verify_terminal_gain(const irt::project& project, std::string_view instance,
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

hydrated_parameters verify_gain_project(irt::project& project, const graph_configuration* requested)
{
    hydrated_parameters effective{};
    if (requested) {
        if (project.sim.limits.begin() != 0 || project.sim.limits.end() != requested->end_day)
            throw run_error("INITIALIZATION_ERROR", "Unexpected hydrated 6D time bounds");
        effective.configuration.end_day = static_cast<int>(project.sim.limits.end());
        effective.configuration.samples_per_day = requested->samples_per_day;
    }
    const auto constant = [&](std::string_view instance, std::string_view atom) {
        const auto& model = checked_model(project, instance, atom, irt::dynamics_type::constant);
        const auto value = irt::get_dyn<irt::constant>(model).value;
        if (!std::isfinite(value) || value != instance_parameter(project, instance, atom).reals[irt::constant_tag::value])
            throw run_error("INITIALIZATION_ERROR", "Unexpected effective value at " + series_path(instance, atom));
        return value;
    };
    for (std::size_t i = 0; i < std::size(cells); ++i) {
        const auto cell = cells[i];
        const auto& b = irt::get_dyn<irt::qss3_integrator>(
            checked_model(project, cell, "B", irt::dynamics_type::qss3_integrator));
        const auto& parameter = instance_parameter(project, cell, "B");
        if (b.X != parameter.reals[irt::qss_integrator_tag::X] || b.dQ != parameter.reals[irt::qss_integrator_tag::dQ])
            throw run_error("INITIALIZATION_ERROR", "Unexpected effective integrator parameters at " + series_path(cell, "B"));
        const auto area = constant(cell, "A");
        const auto growth = constant(cell, "r");
        const auto kappa = constant(cell, "kappa");
        if (requested && b.dQ != requested->quantum)
            throw run_error("INITIALIZATION_ERROR", "Unexpected hydrated quantum at " + series_path(cell, "B"));
        const auto& density = irt::get_dyn<irt::qss3_gain>(
            checked_model(project, cell, "density", irt::dynamics_type::qss3_gain));
        if (density.k != 1.0 / area)
            throw run_error("INITIALIZATION_ERROR", "Invalid effective density gain at " + series_path(cell, "density"));
        effective.density_gains[i] = density.k;
        effective.configuration.quantum = b.dQ;
        effective.configuration.populations[i] = { b.X, area, growth, kappa };
        for (const auto& output : cell_outputs)
            if (output.logical != output.gain_source)
                verify_terminal_gain(project, cell, output);
    }
    for (std::size_t i = 0; i < std::size(edges); ++i) {
        const auto edge = edges[i];
        effective.configuration.conductances[i] = constant(edge, "G");
        for (const auto& output : edge_outputs)
            if (output.logical != output.gain_source)
                verify_terminal_gain(project, edge, output);
    }
    if (requested && effective.configuration != *requested)
        throw run_error("INITIALIZATION_ERROR", "Hydrated 6D configuration differs from request");
    return effective;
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
    grid_sink(int intervals, int samples_per_day)
      : m_intervals(intervals), m_samples_per_day(samples_per_day)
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
    int m_samples_per_day;
    std::unordered_map<irt::observer_id, series*> m_channels;
};
int run_project(std::string_view scenario, std::string_view variant, const graph_configuration* requested)
{
    if (scenario != "pure" && scenario != "logistic")
        throw std::invalid_argument("Unknown native 6D scenario");
    const bool use_gain = variant == gain_variant;
    if (!use_gain && variant != division_variant)
        throw std::invalid_argument("Unknown native 6D registry");

    const auto start = clock_type::now();
    const bool pure = scenario == "pure";
    const auto filename = pure ? "WeightedPure.pirt" : "Weighted.pirt";
    const int historical_end_day = pure ? 1000 : 300;
    const int end_day = requested ? requested->end_day : historical_end_day;
    const int samples_per_day = requested ? requested->samples_per_day : historical_samples_per_day;
    const int intervals = end_day * samples_per_day;
    const auto executable = irt::get_executable_directory();
    require_native(executable, "NATIVE_PROJECT_LOAD_ERROR", "Locate native runner");
    const auto directory = executable->to_std_path().parent_path().generic_u8string();
    irt::path assets(std::string_view(reinterpret_cast<const char*>(directory.data()), directory.size()));
    assets /= "graph6d";
    if (use_gain)
        assets /= gain_variant;
    auto registry = assets;
    registry /= "components";
    std::error_code registry_error;
    if (!std::filesystem::is_directory(registry.to_std_path(), registry_error))
        throw run_error("NATIVE_PROJECT_NOT_FOUND", "Native component registry is unavailable");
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
    require_native(modeling.fill_components(), "NATIVE_PROJECT_LOAD_ERROR", "Load native registry");

    auto file = irt::file::open(project_path, irt::file_mode(irt::file_open_options::read));
    require_native(file, "NATIVE_PROJECT_NOT_FOUND", "Open native project");
    require_native(modeling.ids.read([&](const auto& ids, auto) {
        return modeling.files.read([&](const auto& files, auto) {
            return irt::load_project(project, files, ids, *file, project_path.sv());
        });
    }), "NATIVE_PROJECT_LOAD_ERROR", "Load native project");
    if (project.sim.limits.begin() != 0 || project.sim.limits.end() != historical_end_day)
        throw run_error("NATIVE_PROJECT_LOAD_ERROR", "Unexpected native project horizon");

    grid_sink sink(intervals, samples_per_day);
    if (use_gain) {
        if (project.sim.models.ssize() != 232 || project.parameters.ssize() != 53 ||
            project.variable_observers.size() != 1)
            throw run_error("NATIVE_PROJECT_LOAD_ERROR", "Unexpected structure of the native gain project");
        if (requested)
            apply_configuration(project, *requested);
        prepare_density_gains(project);
    } else {
        if (!project.variable_observers.can_alloc(1) && !project.variable_observers.grow<3, 2>(1))
            throw run_error("INITIALIZATION_ERROR", "Could not allocate native observation group");
        auto& group = project.variable_observers.alloc();
        group.name = "6D";
        group.timestep = { 1, 100 };
    }
    auto& group = *project.variable_observers.begin();
    for (const auto cell : cells)
        for (const auto output : cell_outputs)
            sink.add(project, group, cell, output, use_gain);
    for (const auto edge : edges)
        for (const auto output : edge_outputs)
            sink.add(project, group, edge, output, use_gain);
    if (group.size() != max_series || group.size() != sink.channels.size() ||
        group.timestep.to_double() != observation_step)
        throw run_error("INITIALIZATION_ERROR", "Unexpected configuration of the native observation group");

    require_native(project.simulation_init(modeling), "INITIALIZATION_ERROR", "Initialize native project");
    hydrated_parameters effective{};
    if (use_gain)
        effective = verify_gain_project(project, requested);
    sink.bind(group);
    irt::simulation_player player(project.sim);
    player.set_observation_sink(&sink);
    require_native(player.keep_history(false), "INITIALIZATION_ERROR", "Configure native simulation player");
    const auto simulation_start = clock_type::now();
    require_native(player.start(), "INITIALIZATION_ERROR", "Start native simulation player");
    while (!player.finished())
        require_native(player.advance(std::chrono::milliseconds(100)), "EXECUTION_ERROR", "Advance native simulation player");
    const auto simulation_end = clock_type::now();

    for (auto& channel : sink.channels) {
        if (std::abs(channel.last_raw_time - end_day) > alignment_epsilon)
            throw run_error("OBSERVATION_ERROR", "Missing native observation endpoint for " + channel.native_path);
        channel.fill_before(end_day + 2 * alignment_epsilon);
        for (const auto value : channel.values)
            if (!std::isfinite(value))
                throw run_error("OBSERVATION_ERROR", "Incomplete native observation grid for " + channel.native_path);
    }

    const auto serialization_start = clock_type::now();
    rapidjson::StringBuffer buffer;
    json_writer writer(buffer);
    writer.StartObject();
    writer.Key("schemaVersion"); writer.Int(requested ? 2 : 1);
    writer.Key("experimentId"); writer.String("6D");
    writer.Key("status"); writer.String("completed");
    writer.Key("source"); writer.String("irritator-native");
    writer.Key("solver"); writer.String("QSS3");
    writer.Key("engineVersion"); writer.String(IRRITATOR_RUNNER_ENGINE_VERSION);
    writer.Key("scenario"); writer.String(scenario.data(), static_cast<rapidjson::SizeType>(scenario.size()));
    writer.Key("project"); writer.String(filename);
    writer.Key("nativeVariant"); writer.String(variant.data(), static_cast<rapidjson::SizeType>(variant.size()));
    writer.Key("beginDay"); writer.Int(0);
    writer.Key("endDay"); writer.Int(end_day);
    writer.Key("observationStepDay"); writer.Double(observation_step);
    writer.Key("sampleStepDay"); writer.Double(1.0 / samples_per_day);
    writer.Key("frameCount"); writer.Int(intervals + 1);
    writer.Key("nativeModelCount"); writer.Int(project.sim.models.ssize());
    writer.Key("steps"); writer.Uint64(player.step());
    writer.Key("simulationMs"); writer.Double(std::chrono::duration<double, std::milli>(simulation_end - simulation_start).count());
    writer.Key("prepareMs"); writer.Double(std::chrono::duration<double, std::milli>(simulation_start - start).count());
    if (requested)
        write_configuration(writer, scenario, effective);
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
    writer.Key("serializationMs");
    writer.Double(std::chrono::duration<double, std::milli>(clock_type::now() - serialization_start).count());
    writer.EndObject();
    if (requested && buffer.GetSize() > 24 * 1024 * 1024)
        throw run_error("LIMIT_EXCEEDED", "Configured native 6D JSON exceeds the 24 MiB budget");
    std::cout.write(buffer.GetString(), static_cast<std::streamsize>(buffer.GetSize()));
    std::cout.flush();
    return std::cout ? 0 : 3;
}
} // namespace

int run_graph6d(std::string_view scenario, std::string_view variant)
{
    return run_project(scenario, variant, nullptr);
}

int run_configured_graph6d(const rapidjson::Value& request)
{
    const auto [scenario, config] = read_request(request);
    return run_project(scenario, gain_variant, &config);
}
