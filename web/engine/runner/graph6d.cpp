// Distributed under the Boost Software License, Version 1.0.
#include "graph-observations.hpp"

#include <iostream>

namespace {
using namespace graph6d;
using namespace graph_native;
constexpr int historical_samples_per_day = 10;
constexpr std::size_t max_series = 82;
constexpr std::string_view division_variant = "graph-density-weighted";
static_assert(std::size(cells) * std::size(cell_outputs) +
              std::size(edges) * std::size(edge_outputs) == max_series);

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
    const auto assets = find_assets(use_gain);
    auto project_path = assets;
    project_path /= filename;

    irt::journal_scope journal;
    irt::modeling modeling;
    irt::project project;
    load_registry(modeling, assets);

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

    finish_grid(sink, end_day);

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
    write_grid(writer, sink);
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
