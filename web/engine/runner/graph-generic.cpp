// Distributed under the Boost Software License, Version 1.0.
#include "graph-observations.hpp"
#include "dated-qss-observation.hpp"

#include <rapidjson/document.h>

#include <bit>
#include <cstdlib>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <map>
#include <optional>
#include <set>
#include <span>
#include <sstream>
#include <tuple>

namespace {
using namespace graph_native;
using graph6d::json_writer;
using rapidjson::Value;
constexpr auto graph_file = "CustomGraph.irt";
constexpr auto project_file = "CustomGraph.pirt";
constexpr std::size_t max_response_bytes = 24 * 1024 * 1024;
constexpr irt::simulation_player::step_type default_step_budget = 500'000;
constexpr irt::simulation_player::step_type qualification_step_budget = 1'000'000;

struct population {
    std::string id;
    graph6d::population_parameters parameters;
    double x;
    double y;
    double quantum;
};

struct exchange {
    std::string id;
    int first;
    int second;
    double conductance;
};

enum class observation_profile { biomass, spatial, spatial_flux, complete };

std::string_view profile_name(observation_profile profile)
{
    switch (profile) {
    case observation_profile::biomass: return "biomass";
    case observation_profile::spatial: return "spatial";
    case observation_profile::spatial_flux: return "spatial-flux";
    case observation_profile::complete: return "complete";
    }
    return {};
}

struct configuration {
    int version;
    int end_day;
    int samples_per_day;
    observation_profile profile;
    std::vector<population> populations;
    std::vector<exchange> edges;
    std::vector<int> degrees;

    std::size_t cell_series() const
    {
        return profile == observation_profile::complete ? std::size(cell_outputs)
             : profile == observation_profile::biomass ? 1 : 2;
    }

    std::size_t edge_series() const
    {
        return profile == observation_profile::complete ? std::size(edge_outputs)
             : profile == observation_profile::spatial_flux ? 1 : 0;
    }
};

bool qualification_enabled(const configuration& config)
{
    // Inherited from the local process or Fastify server, outside the request schema.
    const auto* flag = std::getenv("IRRITATOR_GUIERS_7A_BIS");
    return flag && std::string_view(flag) == "1" && config.version == 2 &&
           config.end_day == 100 && config.profile == observation_profile::spatial &&
           config.populations.size() == 449 && config.edges.size() == 679;
}

bool native_spatial_observation_enabled()
{
    const auto* flag = std::getenv("IRRITATOR_SPATIAL_NATIVE_OBSERVATION");
    return flag && std::string_view(flag) == "1";
}

void fields(const Value& value, std::initializer_list<const char*> names)
{
    if (!value.IsObject() || value.MemberCount() != names.size() ||
        !std::ranges::all_of(names, [&](const char* name) { return value.HasMember(name); }))
        throw std::invalid_argument("Missing or unexpected generic graph fields");
}

double number(const Value& value, double min, double max, std::string_view field)
{
    if (!value.IsNumber() || !std::isfinite(value.GetDouble()) ||
        value.GetDouble() < min || value.GetDouble() > max)
        throw std::invalid_argument("Invalid graph value: " + std::string(field));
    return value.GetDouble() == 0 ? 0.0 : value.GetDouble();
}

std::string id(const Value& value)
{
    const auto letter = [](char c) { return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'); };
    if (value.IsString()) {
        const std::string_view name(value.GetString(), value.GetStringLength());
        if (!name.empty() && name.size() <= 24 && letter(name.front()) &&
            std::ranges::all_of(name, [&](char c) { return letter(c) || (c >= '0' && c <= '9') || c == '_' || c == '-'; }))
            return std::string(name);
    }
    throw std::invalid_argument("Invalid graph identifier");
}

configuration read_configuration(Value& request, int native_centidays = 1,
                                 bool use_dated_observation = false)
{
    fields(request, { "schemaVersion", "kind", "simulation", "observationProfile", "populations", "edges" });
    const auto version = number(request["schemaVersion"], 1, 2, "schemaVersion");
    if (version != 1 && version != 2)
        throw std::invalid_argument("Unknown graph contract version");
    const bool extended = version == 2;
    if (request["kind"] != "graph-generic")
        throw std::invalid_argument("Unknown graph contract");
    const auto& sim = request["simulation"];
    fields(sim, { "beginDay", "endDay", extended ? "quantum" : "quantumKg", "sampleStepDay" });
    number(sim["beginDay"], 0, 0, "beginDay");
    const auto end = number(sim["endDay"], 1, 1000, "endDay");
    const auto step = number(sim["sampleStepDay"], 0.1, 1, "sampleStepDay");
    if (end != std::floor(end) || (step != 0.1 && step != 0.5 && step != 1.0))
        throw std::invalid_argument("Invalid graph time grid");
    const auto& profile_value = request["observationProfile"];
    const auto profile = [&] {
        for (const auto candidate : { observation_profile::biomass, observation_profile::complete,
                                     observation_profile::spatial, observation_profile::spatial_flux }) {
            const auto name = profile_name(candidate);
            if (profile_value.IsString() && name == std::string_view(profile_value.GetString(), profile_value.GetStringLength()) &&
                (extended || candidate == observation_profile::biomass || candidate == observation_profile::complete))
                return candidate;
        }
        throw std::invalid_argument("Unknown observation profile");
    }();
    double quantum_value;
    bool density_quantum = false;
    if (extended) {
        const auto& quantum = sim["quantum"];
        fields(quantum, { "unit", "value" });
        density_quantum = quantum["unit"] == "kg/km2";
        if (!density_quantum && quantum["unit"] != "kg")
            throw std::invalid_argument("Unknown graph quantum unit");
        quantum_value = number(quantum["value"], density_quantum ? 0.001 : 0.000001, 10'000, "quantum.value");
    } else {
        quantum_value = number(sim["quantumKg"], 0.000001, 10'000, "quantumKg");
    }
    configuration config{ static_cast<int>(version), static_cast<int>(end),
        static_cast<int>(std::lround(1.0 / step)), profile };
    const auto& cells = request["populations"];
    auto& edges = request["edges"];
    const unsigned max_cells = extended ? 449 : 100;
    const unsigned max_edges = extended ? 679 : 300;
    if (!cells.IsArray() || cells.Empty() || cells.Size() > max_cells || !edges.IsArray() || edges.Size() > max_edges)
        throw std::invalid_argument("Graph requires 1–" + std::to_string(max_cells) +
                                    " populations and up to " + std::to_string(max_edges) + " connections");
    std::map<std::string, int> cell_indices;
    std::set<std::string> ids;
    for (const auto& cell : cells.GetArray()) {
        fields(cell, { "id", "position", "initialBiomassKg", "areaKm2", "growthPerDay", "capacityDensityKgKm2" });
        const auto name = id(cell["id"]);
        if (!ids.insert(name).second)
            throw std::invalid_argument("Duplicate graph identifier " + name);
        cell_indices.emplace(name, static_cast<int>(config.populations.size()));
        const auto& position = cell["position"];
        fields(position, { "x", "y" });
        const auto area = number(cell["areaKm2"], extended ? 0.000004 : 0.01, 10'000, "areaKm2");
        const auto kappa = number(cell["capacityDensityKgKm2"], 0.01, 100'000, "capacityDensityKgKm2");
        const auto capacity = area * kappa;
        const auto quantum = density_quantum ? area * quantum_value : quantum_value;
        if (!std::isfinite(1.0 / area) || !std::isfinite(capacity) || capacity <= 0 ||
            !std::isfinite(quantum) || quantum <= 0 || quantum > 10'000)
            throw std::invalid_argument("Invalid derived density gain, capacity or quantum at " + name);
        config.populations.push_back({ name, {
            number(cell["initialBiomassKg"], 0, 1'000'000, "initialBiomassKg"),
            area,
            number(cell["growthPerDay"], 0, 10, "growthPerDay"),
            kappa,
        }, number(position["x"], 0, 660, "x"), number(position["y"], 0, 450, "y"), quantum });
    }
    config.degrees.resize(config.populations.size());
    std::set<std::pair<int, int>> pairs;
    for (auto& edge : edges.GetArray()) {
        fields(edge, { "id", "sourceId", "targetId", "conductanceKm2PerDay" });
        const auto name = id(edge["id"]);
        if (!ids.insert(name).second)
            throw std::invalid_argument("Duplicate graph identifier " + name);
        const auto source = id(edge["sourceId"]);
        const auto target = id(edge["targetId"]);
        if (source == target)
            throw std::invalid_argument("Self-loop at " + name);
        if (!cell_indices.contains(source) || !cell_indices.contains(target))
            throw std::invalid_argument("Unknown endpoint at " + name);
        if (target < source)
            edge["sourceId"].Swap(edge["targetId"]);
        const int first = cell_indices.at(std::min(source, target));
        const int second = cell_indices.at(std::max(source, target));
        if (!pairs.emplace(first, second).second)
            throw std::invalid_argument("Duplicate connection at " + name);
        config.edges.push_back({ name, first, second,
            number(edge["conductanceKm2PerDay"], 0, 100, "conductanceKm2PerDay") });
        ++config.degrees[first];
        ++config.degrees[second];
    }
    const auto series = config.cell_series() * cells.Size() + config.edge_series() * edges.Size();
    if (series * (config.end_day * config.samples_per_day + 1) > 1'000'000)
        throw std::invalid_argument("Web grid exceeds 1,000,000 values");
    // In dated Spatial with flux the atoms are read once per returned date.
    // Passive runs still reserve the full native resampling grid.
    const auto native_intervals = use_dated_observation && profile == observation_profile::spatial_flux
        ? config.end_day * config.samples_per_day : config.end_day * 100 / native_centidays;
    if (series * (native_intervals + 1) > 12'000'000)
        throw std::invalid_argument("Native observation grid exceeds 12,000,000 candidate values");
    return config;
}

void access_path(json_writer& writer, const std::string& instance, std::string_view atom)
{
    writer.Key("access");
    writer.StartArray();
    writer.String("root");
    writer.String(instance.c_str());
    writer.String(atom.data(), static_cast<rapidjson::SizeType>(atom.size()));
    writer.EndArray();
}

template<class Callback>
void for_outputs(const configuration& config, Callback callback)
{
    for (const auto& cell : config.populations) {
        for (const auto output : std::span(cell_outputs).first(config.cell_series()))
            callback(cell.id, output);
    }
    if (config.edge_series() != 0)
        for (const auto& edge : config.edges)
            for (const auto output : std::span(edge_outputs).first(config.edge_series()))
                callback(edge.id, output);
}

void write_pirt(json_writer& writer, const configuration& config)
{
    writer.StartObject();
    writer.Key("begin"); writer.Double(0);
    writer.Key("end"); writer.Double(config.end_day);
    writer.Key("component-type"); writer.String("simple");
    writer.Key("component-path"); writer.String("user");
    writer.Key("component-directory"); writer.String(gain_variant.data());
    writer.Key("component-file"); writer.String(graph_file);
    writer.Key("parameters"); writer.StartObject();
    writer.Key("global"); writer.StartArray();
    const auto parameter = [&](const std::string& instance, const char* atom, double value, double second = 0.0) {
        writer.StartObject();
        writer.Key("name"); writer.String(atom);
        access_path(writer, instance, atom);
        writer.Key("parameter"); writer.StartObject();
        writer.Key("real"); writer.StartArray();
        writer.Double(value); writer.Double(second); writer.Double(0); writer.Double(0); writer.EndArray();
        writer.Key("integer"); writer.StartArray();
        for (int i = 0; i < 4; ++i)
            writer.Int(0);
        writer.EndArray(); writer.EndObject(); writer.EndObject();
    };
    for (const auto& cell : config.populations) {
        parameter(cell.id, "B", cell.parameters.biomass, cell.quantum);
        parameter(cell.id, "A", cell.parameters.area);
        parameter(cell.id, "r", cell.parameters.growth);
        parameter(cell.id, "kappa", cell.parameters.kappa);
        parameter(cell.id, "density", 1.0 / cell.parameters.area);
    }
    for (const auto& edge : config.edges)
        parameter(edge.id, "G", edge.conductance);
    writer.EndArray(); writer.EndObject();
    writer.Key("observations"); writer.StartObject();
    writer.Key("global"); writer.StartArray(); writer.StartObject();
    writer.Key("name"); writer.String("Graphe");
    writer.Key("models"); writer.StartArray();
    for_outputs(config, [&](const auto& instance, output_paths output) {
        writer.StartObject();
        writer.Key("name"); writer.String(output.gain_source.data());
        access_path(writer, instance, output.gain_source);
        writer.Key("color"); writer.StartArray();
        writer.Double(0.2); writer.Double(0.55); writer.Double(0.68); writer.Double(1);
        writer.EndArray();
        writer.Key("type"); writer.String("line");
        writer.EndObject();
    });
    writer.EndArray(); writer.EndObject(); writer.EndArray(); writer.EndObject();
    writer.EndObject();
}

bool has_isolated(const configuration& config)
{
    return std::ranges::find(config.degrees, 0) != config.degrees.end();
}

void write_irt(json_writer& writer, const configuration& config)
{
    writer.StartObject();
    writer.Key("name"); writer.String("CustomGraph");
    writer.Key("type"); writer.String("simple");
    writer.Key("children"); writer.StartArray();
    int counter = 0;
    const auto child = [&](const std::string& name, double x, double y, const char* file) {
        writer.StartObject();
        writer.Key("id"); writer.Int(counter++);
        writer.Key("x"); writer.Double(x * 4);
        writer.Key("y"); writer.Double(y * 4);
        writer.Key("name"); writer.String(name.c_str());
        writer.Key("configurable"); writer.Bool(false);
        writer.Key("observable"); writer.Bool(false);
        writer.Key("type"); writer.String("component");
        writer.Key("component-type"); writer.String("simple");
        writer.Key("path"); writer.String("user");
        writer.Key("directory"); writer.String(gain_variant.data());
        writer.Key("file"); writer.String(file);
        writer.EndObject();
    };
    for (const auto& cell : config.populations)
        child(cell.id, cell.x, cell.y, "Cell.irt");
    for (const auto& edge : config.edges) {
        const auto& a = config.populations[edge.first];
        const auto& b = config.populations[edge.second];
        child(edge.id, (a.x + b.x) / 2, (a.y + b.y) / 2, "Edge.irt");
    }
    const int zero = counter;
    if (has_isolated(config)) {
        writer.StartObject();
        writer.Key("id"); writer.Int(zero);
        writer.Key("x"); writer.Double(0);
        writer.Key("y"); writer.Double(0);
        writer.Key("name"); writer.String("_zero");
        writer.Key("configurable"); writer.Bool(false);
        writer.Key("observable"); writer.Bool(true);
        writer.Key("type"); writer.String("constant");
        writer.Key("dynamics"); writer.StartObject();
        writer.Key("type"); writer.String("constant");
        writer.Key("value"); writer.Double(0);
        writer.Key("offset"); writer.Double(0);
        writer.EndObject(); writer.EndObject();
    }
    writer.EndArray();
    writer.Key("connections"); writer.StartArray();
    const auto connect = [&](int source, const char* output, int destination, const char* input) {
        writer.StartObject();
        writer.Key("type"); writer.String("internal");
        writer.Key("source"); writer.Int(source);
        writer.Key("port-source");
        if (output) writer.String(output);
        else writer.Int(0);
        writer.Key("destination"); writer.Int(destination);
        writer.Key("port-destination"); writer.String(input);
        writer.EndObject();
    };
    int edge_index = static_cast<int>(config.populations.size());
    for (const auto& edge : config.edges) {
        connect(edge.first, "rho", edge_index, "rho_i");
        connect(edge_index, "to_i", edge.first, "flux");
        connect(edge_index, "one", edge.first, "degree");
        connect(edge.second, "rho", edge_index, "rho_j");
        connect(edge_index, "to_j", edge.second, "flux");
        connect(edge_index++, "one", edge.second, "degree");
    }
    for (int i = 0; i < std::ssize(config.degrees); ++i)
        if (config.degrees[i] == 0) {
            connect(zero, nullptr, i, "flux");
            connect(zero, nullptr, i, "degree");
        }
    writer.EndArray(); writer.EndObject();
}

void load_graph(irt::modeling& modeling, irt::project& project,
                std::span<const char> graph, std::span<const char> pirt)
{
    const auto loaded = modeling.ids.write([&](auto& ids) {
        return modeling.files.write([&](auto& files) -> irt::status {
            const auto cell = files.find_file("user", gain_variant, "Cell.irt");
            const auto edge = files.find_file("user", gain_variant, "Edge.irt");
            if (!files.file_paths.exists(cell) || !files.file_paths.exists(edge))
                throw run_error("NATIVE_PROJECT_NOT_FOUND", "Cell.irt or Edge.irt is unavailable");
            const auto parent = files.file_paths.get(cell).parent;
            auto& directory = files.dir_paths.get(parent);
            if ((!files.file_paths.can_alloc(1) && !files.file_paths.template grow<3, 2>()) ||
                (!directory.children.can_alloc(1) && !directory.children.template grow<3, 2>()) ||
                !ids.can_alloc_component(1))
                throw run_error("INITIALIZATION_ERROR", "Could not register the generated component");
            auto& file = files.file_paths.alloc();
            file.path = graph_file;
            file.type = irt::file_type::component_file;
            file.parent = parent;
            const auto id = ids.alloc_component();
            ids.component_file_paths[id].file = files.file_paths.get_id(file);
            directory.children.emplace_back(ids.component_file_paths[id].file);
            if (const auto loaded = irt::load_component(files, ids, id, graph); !loaded)
                return loaded;
            return irt::load_project(project, files, ids, pirt);
        });
    });
    if (!loaded && irt::current_journal) {
        irt::log_record entry;
        while (irt::current_journal->pop(entry))
            if (entry.level <= irt::log_level::error)
                std::cerr << entry.msg.sv() << '\n';
    }
    require_native(loaded, "NATIVE_PROJECT_LOAD_ERROR", "Load generated native graph and project");
}

using connectivity = std::map<std::pair<irt::model_id, int>, std::vector<irt::model_id>>;

void apply_parameters(irt::project& project, const configuration& config)
{
    const auto set_constant = [&](const std::string& instance, const char* atom, double value) {
        instance_parameter(project, instance, atom).reals[irt::constant_tag::value] = value;
    };
    for (const auto& cell : config.populations) {
        auto& b = instance_parameter(project, cell.id, "B").reals;
        b[irt::qss_integrator_tag::X] = cell.parameters.biomass;
        b[irt::qss_integrator_tag::dQ] = cell.quantum;
        set_constant(cell.id, "A", cell.parameters.area);
        set_constant(cell.id, "r", cell.parameters.growth);
        set_constant(cell.id, "kappa", cell.parameters.kappa);
        instance_parameter(project, cell.id, "density").reals[irt::qss_gain_tag::k] = 1.0 / cell.parameters.area;
    }
    for (const auto& edge : config.edges)
        set_constant(edge.id, "G", edge.conductance);
}

connectivity incoming_connections(const irt::simulation& sim, int& count)
{
    connectivity incoming;
    for (const auto& model : sim.models)
        irt::dispatch(model, [&](const auto& dyn) {
            if constexpr (irt::has_output_port<std::remove_cvref_t<decltype(dyn)>>)
                for (const auto& port : dyn.y)
                    sim.for_each(port, [&](const auto& destination, int input) {
                        incoming[{sim.models.get_id(destination), input}].push_back(sim.models.get_id(model));
                        ++count;
                    });
        });
    return incoming;
}

void collect_sum_sources(const irt::simulation& sim, const connectivity& inputs, irt::model_id model,
                         std::multiset<irt::model_id>& sources)
{
    if (sim.models.get(model).type != irt::dynamics_type::qss3_sum_4) {
        sources.insert(model);
        return;
    }
    for (int port = 0; port < 4; ++port)
        if (const auto found = inputs.find({model, port}); found != inputs.end())
            for (const auto source : found->second)
                collect_sum_sources(sim, inputs, source, sources);
}

std::vector<double> verify_project(irt::project& project, configuration& config, int& coupling_count)
{
    const auto inputs = incoming_connections(project.sim, coupling_count);
    const auto lookup = [&](std::string_view instance, std::string_view atom) {
        return resolve_model(project, instance, atom).second;
    };
    const auto internal = [&](const std::string& instance, irt::dynamics_type type, irt::model_id exclude) {
        const auto tree = resolve_model(project, instance, "flux").first;
        auto found = irt::undefined<irt::model_id>();
        for (const auto& child : project.tree_nodes.try_to_get(tree)->children) {
            if (!child.is_model() || child.mdl == exclude || project.sim.models.get(child.mdl).type != type)
                continue;
            if (irt::is_defined(found))
                throw run_error("INITIALIZATION_ERROR", "Ambiguous internal edge model at " + instance);
            found = child.mdl;
        }
        if (!irt::is_defined(found))
            throw run_error("INITIALIZATION_ERROR", "Missing internal edge model at " + instance);
        return found;
    };
    const auto wired = [&](irt::model_id source, irt::model_id dest, int port) {
        const auto found = inputs.find({dest, port});
        return found != inputs.end() && found->second == std::vector{source};
    };
    const auto constant = [&](const std::string& instance, const char* atom, double expected) {
        const auto& model = checked_model(project, instance, atom, irt::dynamics_type::constant);
        const auto effective = irt::get_dyn<irt::constant>(model).value;
        if (effective != expected || effective != instance_parameter(project, instance, atom).reals[irt::constant_tag::value])
            throw run_error("INITIALIZATION_ERROR", "Invalid hydrated constant at " + series_path(instance, atom));
        return effective;
    };
    std::vector<std::multiset<irt::model_id>> flux_sources(config.populations.size());
    auto degree_sources = flux_sources;
    for (auto& edge : config.edges) {
        const auto& a = config.populations[edge.first].id;
        const auto& b = config.populations[edge.second].id;
        const auto g = lookup(edge.id, "G");
        const auto gradient = internal(edge.id, irt::dynamics_type::qss3_wsum_2, g);
        if (!wired(lookup(a, "density"), gradient, 0) || !wired(lookup(b, "density"), gradient, 1))
            throw run_error("INITIALIZATION_ERROR", "Invalid density couplings at " + edge.id);
        flux_sources[edge.first].insert(lookup(edge.id, "reverse"));
        flux_sources[edge.second].insert(lookup(edge.id, "flux"));
        const auto one = internal(edge.id, irt::dynamics_type::constant, g);
        if (irt::get_dyn<irt::constant>(project.sim.models.get(one)).value != 1.0)
            throw run_error("INITIALIZATION_ERROR", "Invalid degree source at " + edge.id);
        degree_sources[edge.first].insert(one);
        degree_sources[edge.second].insert(one);
        edge.conductance = constant(edge.id, "G", edge.conductance);
        verify_terminal_gain(project, edge.id, edge_outputs[0]);
    }
    std::vector<double> gains;
    for (std::size_t i = 0; i < config.populations.size(); ++i) {
        auto& cell = config.populations[i];
        auto& parameters = cell.parameters;
        const auto& b = irt::get_dyn<irt::qss3_integrator>(
            checked_model(project, cell.id, "B", irt::dynamics_type::qss3_integrator));
        if (b.X != parameters.biomass || b.dQ != cell.quantum)
            throw run_error("INITIALIZATION_ERROR", "Invalid hydrated integrator at " + cell.id);
        parameters = { b.X, constant(cell.id, "A", parameters.area), constant(cell.id, "r", parameters.growth),
            constant(cell.id, "kappa", parameters.kappa) };
        const auto& density = irt::get_dyn<irt::qss3_gain>(
            checked_model(project, cell.id, "density", irt::dynamics_type::qss3_gain));
        if (density.k != 1.0 / parameters.area)
            throw run_error("INITIALIZATION_ERROR", "Invalid hydrated density gain at " + cell.id);
        gains.push_back(density.k);
        for (const auto output : cell_outputs)
            if (output.logical != output.gain_source)
                verify_terminal_gain(project, cell.id, output);
        if (config.degrees[i] == 0) {
            irt::unique_id_path path;
            path.emplace_back("root");
            path.emplace_back("_zero");
            const auto zero = project.get_model_path(path);
            if (!zero || project.sim.models.get(zero->second).type != irt::dynamics_type::constant ||
                irt::get_dyn<irt::constant>(project.sim.models.get(zero->second)).value != 0)
                throw run_error("INITIALIZATION_ERROR", "Missing native zero source");
            flux_sources[i].insert(zero->second);
            degree_sources[i].insert(zero->second);
        }
        const auto check_sum = [&](std::string_view atom, const auto& expected) {
            std::multiset<irt::model_id> actual;
            if (const auto found = inputs.find({lookup(cell.id, atom), 0}); found != inputs.end())
                for (const auto source : found->second)
                    collect_sum_sources(project.sim, inputs, source, actual);
            if (actual != expected)
                throw run_error("INITIALIZATION_ERROR", "Invalid aggregate at " + series_path(cell.id, atom));
        };
        check_sum("diffusion", flux_sources[i]);
        check_sum("degree", degree_sources[i]);
    }
    return gains;
}

double elapsed_ms(clock_type::duration elapsed)
{
    return std::chrono::duration<double, std::milli>(elapsed).count();
}

int output_json(const rapidjson::StringBuffer& buffer)
{
    if (buffer.GetSize() > max_response_bytes)
        throw run_error("LIMIT_EXCEEDED", "Native graph JSON exceeds the 24 MiB budget");
    std::cout.write(buffer.GetString(), static_cast<std::streamsize>(buffer.GetSize()));
    std::cout.flush();
    return std::cout ? 0 : 3;
}

int export_project(const irt::path& assets, const rapidjson::StringBuffer& graph,
                   const rapidjson::StringBuffer& pirt, const irt::project& project,
                   const grid_sink& sink)
{
    rapidjson::StringBuffer mapping;
    json_writer map_writer(mapping);
    map_writer.StartObject();
    for (const auto& channel : sink.channels) {
        irt::unique_id_path path;
        const auto slash = channel.native_path.rfind('/');
        path.emplace_back("root");
        path.emplace_back(std::string_view(channel.native_path).substr(5, slash - 5));
        path.emplace_back(std::string_view(channel.native_path).substr(slash + 1));
        const auto target = project.get_model_path(path);
        if (!target)
            throw run_error("INITIALIZATION_ERROR", "Missing exported observation model");
        map_writer.Key(channel.logical_path.c_str());
        map_writer.StartObject();
        map_writer.Key("path"); map_writer.String(channel.native_path.c_str());
        map_writer.Key("id"); map_writer.Uint64(irt::ordinal(target->second));
        map_writer.EndObject();
    }
    map_writer.EndObject();

    rapidjson::StringBuffer result;
    json_writer writer(result);
    writer.StartObject();
    writer.Key(project_file);
    writer.String(pirt.GetString(), static_cast<rapidjson::SizeType>(pirt.GetSize()));
    writer.Key("components/" "graph-6d-gain-observation/" "CustomGraph.irt");
    writer.String(graph.GetString(), static_cast<rapidjson::SizeType>(graph.GetSize()));
    writer.Key("observations-map.json");
    writer.String(mapping.GetString(), static_cast<rapidjson::SizeType>(mapping.GetSize()));
    for (const auto component : {"Cell.irt", "Edge.irt"}) {
        auto file = assets;
        file /= "components";
        file /= gain_variant;
        file /= component;
        std::ifstream input(file.to_std_path(), std::ios::binary);
        if (!input)
            throw run_error("NATIVE_PROJECT_NOT_FOUND", "Missing qualified component");
        const std::string contents((std::istreambuf_iterator<char>(input)), {});
        writer.Key((std::string("components/") + std::string(gain_variant) + "/" + component).c_str());
        writer.String(contents.c_str(), static_cast<rapidjson::SizeType>(contents.size()));
    }
    writer.EndObject();
    return output_json(result);
}

struct physical_counters {
    std::uint64_t steps = 0;
    std::uint64_t transitions = 0;
    std::uint64_t passive_control_transitions = 0;
};

double read_native_gain(const irt::model& model, double date)
{
    const auto value = irt::get_dyn<irt::qss3_gain>(model).observation(date, date - model.tl).value;
    if (!std::isfinite(value))
        throw run_error("OBSERVATION_ERROR", "Non-finite native gain observation");
    return value;
}

struct no_physical_trace {
    void operator()(const irt::simulation&) const noexcept {}
};

template<class Trace = no_physical_trace>
physical_counters collect_native_spatial(irt::project& project, const configuration& config,
                                         dated_qss_observation& reader, grid_sink& sink,
                                         std::uint64_t step_budget, Trace trace = {})
{
    auto& sim = project.sim;
    std::vector<const irt::model*> density_models;
    density_models.reserve(config.populations.size());
    for (const auto& cell : config.populations)
        density_models.push_back(&checked_model(project, cell.id, "density", irt::dynamics_type::qss3_gain));
    std::vector<const irt::model*> flux_models;
    if (config.profile == observation_profile::spatial_flux) {
        flux_models.reserve(config.edges.size());
        for (const auto& edge : config.edges) {
            const auto source = edge_outputs[0].gain_source;
            const auto& channel = sink.channels.at(2 * density_models.size() + flux_models.size());
            if (channel.native_path != series_path(edge.id, source))
                throw run_error("INITIALIZATION_ERROR", "Invalid flux observation path for " + edge.id);
            flux_models.push_back(&checked_model(project, edge.id, source, irt::dynamics_type::qss3_gain));
        }
    }

    // run() uses an exclusive limit. Every physical and control step below
    // is additionally gated by next_time(), with an inclusive horizon.
    sim.limits.set_bound(0., std::nextafter(static_cast<double>(config.end_day),
                                           std::numeric_limits<double>::infinity()));
    physical_counters counts;
    double last_physical_date = -1.;
    unsigned same_date_steps = 0;
    const int intervals = config.end_day * config.samples_per_day;
    for (int frame = 0; frame <= intervals; ++frame) {
        const double date = static_cast<double>(frame) / config.samples_per_day;
        while (sim.next_time() <= date) {
            const auto next = sim.next_time();
            if (next < sim.current_time())
                throw run_error("EXECUTION_ERROR", "Physical event moved the clock backwards");
            same_date_steps = next == last_physical_date ? same_date_steps + 1 : 1;
            last_physical_date = next;
            if (counts.steps + reader.control_steps == step_budget || same_date_steps > 2'000) {
                std::ostringstream message;
                message << "Native spatial graph exceeded its step budget at day " << next
                        << " after " << counts.steps << " physical and " << reader.control_steps
                        << " control steps (total limit " << step_budget << ')';
                throw run_error("COMPUTATION_LIMIT", message.str());
            }
            advance_native_simulation(sim, "EXECUTION_ERROR", "Close physical bags");
            trace(sim);
            ++counts.steps;
            for (const auto type : sim.transitions.types()) {
                auto& count = type == irt::dynamics_type::state_observer
                  ? counts.passive_control_transitions : counts.transitions;
                count += sim.transitions.models(type).size();
            }
        }

        const auto before = clock_type::now();
        reader.read(date, step_budget - counts.steps - reader.control_steps);
        for (std::size_t i = 0; i < density_models.size(); ++i) {
            sink.channels[2 * i].values[frame] = reader.value(i);
            sink.channels[2 * i + 1].values[frame] = read_native_gain(*density_models[i], date);
        }
        for (std::size_t i = 0; i < flux_models.size(); ++i)
            sink.channels[2 * density_models.size() + i].values[frame] = read_native_gain(*flux_models[i], date);
        sink.collection_time += clock_type::now() - before;
    }
    sim.limits.set_bound(0., config.end_day);
    return counts;
}

#ifdef IRRITATOR_GUIERS_PROBE
#include "guiers-probe.hpp"
#include "guiers-flux-witness.hpp"
#endif
} // namespace

#ifdef IRRITATOR_GUIERS_PROBE
int run_guiers_probe(const Value& request, const Value& options)
{
    if (options.HasMember("datedFluxWitness"))
        return witness_guiers_flux(request, options);
    return probe_graph(request, options);
}
#endif

int run_generic_graph(const Value& request, bool export_files)
{
    const auto start = clock_type::now();
    rapidjson::Document effective;
    effective.CopyFrom(request, effective.GetAllocator());
    const bool dated = !export_files && native_spatial_observation_enabled();
    auto config = read_configuration(effective, 1, dated);
    const bool dated_flux = dated && config.profile == observation_profile::spatial_flux;
    rapidjson::StringBuffer graph, pirt;
    json_writer graph_writer(graph), pirt_writer(pirt);
    write_irt(graph_writer, config);
    write_pirt(pirt_writer, config);
    const auto generated = clock_type::now();

    const auto assets = find_assets(true);
    irt::journal_scope journal;
    irt::modeling modeling;
    irt::project project;
    load_registry(modeling, assets);
    load_graph(modeling, project, {graph.GetString(), graph.GetSize()}, {pirt.GetString(), pirt.GetSize()});
    const auto loaded = clock_type::now();

    const int intervals = config.end_day * config.samples_per_day;
    grid_sink sink(intervals, config.samples_per_day, true);
    if (project.variable_observers.size() != 1)
        throw run_error("INITIALIZATION_ERROR", "Missing native graph observation group");
    auto& group = *project.variable_observers.begin();
    for_outputs(config, [&](const auto& instance, const auto output) { sink.add(project, group, instance, output, true); });
    if (group.size() != sink.channels.size() || group.timestep.to_double() != observation_step ||
        project.sim.limits.begin() != 0 || project.sim.limits.end() != config.end_day)
        throw run_error("INITIALIZATION_ERROR", "Unexpected native graph time or observations");
    apply_parameters(project, config);
    const auto native_model_count = project.sim.models.ssize();
    std::optional<dated_qss_observation> reader;
    if (dated && (config.profile == observation_profile::spatial || dated_flux)) {
        std::vector<irt::model_id> integrators;
        for (const auto& cell : config.populations)
            integrators.push_back(resolve_model(project, cell.id, "B").second);
        reader.emplace(project.sim, config.end_day);
        reader->attach(integrators);
        group.clear();
    }
    require_native(project.simulation_init(modeling), "INITIALIZATION_ERROR", "Initialize generated native project");
    int couplings = 0;
    const auto gains = verify_project(project, config, couplings);
    if (export_files)
        return export_project(assets, graph, pirt, project, sink);
    const auto control_couplings = reader ? 6 * config.populations.size() + 2 : 0;

    const auto qualification = qualification_enabled(config);
    const auto step_budget = qualification ? qualification_step_budget : default_step_budget;
    auto initialized = clock_type::now();
    physical_counters physical;
    std::uint64_t steps = 0;
    if (reader) {
        reader->bind();
        initialized = clock_type::now();
        physical = collect_native_spatial(project, config, *reader, sink, step_budget);
        steps = physical.steps + reader->control_steps;
    } else {
        sink.bind(group);
        irt::simulation_player player(project.sim);
        player.set_observation_sink(&sink);
        require_native(player.keep_history(false), "INITIALIZATION_ERROR", "Configure native simulation player");
        initialized = clock_type::now();
        require_native(player.start(), "INITIALIZATION_ERROR", "Start native simulation player");
        while (!player.finished()) {
            const auto status = qualification
                ? player.advance(std::chrono::milliseconds(2), step_budget - player.step())
                : player.advance(std::chrono::milliseconds(2));
            const auto observations = sink.exceeded_budget();
            const bool steps_exceeded = qualification ? !player.finished() && player.step() == step_budget
                                                      : player.step() > step_budget;
            if (observations != grid_sink::budget::available || steps_exceeded) {
                const char* cause = "the player step limit";
                switch (observations) {
                case grid_sink::budget::available: break;
                case grid_sink::budget::raw: cause = "the raw observation limit"; break;
                case grid_sink::budget::publications: cause = "the observation publication limit"; break;
                case grid_sink::budget::both: cause = "the raw observation and publication limits"; break;
                }
                std::ostringstream message;
                message << "Native graph reached " << cause << " at day " << std::setprecision(9) << player.current_time()
                        << " after " << player.step() << " steps (limit " << step_budget << "), "
                        << sink.raw_count << " raw samples (limit " << grid_sink::max_raw << "), "
                        << sink.publication_count << " publications (limit " << grid_sink::max_publications << ')';
                throw run_error("COMPUTATION_LIMIT", message.str());
            }
            if (qualification && !status && status.error() == irt::error_code(irt::simulation_errc::memory_error))
                require_native(status, "MEMORY_LIMIT", "Native graph memory allocation failed while advancing");
            require_native(status, "EXECUTION_ERROR", "Advance native simulation player");
        }
        if (player.current_time() != config.end_day)
            throw run_error("EXECUTION_ERROR", "Native graph did not reach its horizon");
        steps = player.step();
    }
    const auto simulated = clock_type::now();
    if (!reader)
        finish_grid(sink, config.end_day);
    const auto collected = clock_type::now();

    rapidjson::StringBuffer result;
    json_writer writer(result);
    writer.StartObject();
    writer.Key("schemaVersion"); writer.Int(config.version);
    writer.Key("kind"); writer.String("graph-generic");
    writer.Key("status"); writer.String("completed");
    writer.Key("source"); writer.String("irritator-native");
    writer.Key("solver"); writer.String("QSS3");
    writer.Key("engineVersion"); writer.String(IRRITATOR_RUNNER_ENGINE_VERSION);
    writer.Key("project"); writer.String(project_file);
    writer.Key("nativeVariant"); writer.String(gain_variant.data());
    writer.Key("beginDay"); writer.Int(0);
    writer.Key("endDay"); writer.Int(config.end_day);
    writer.Key("observationStepDay"); writer.Double(reader ? 1.0 / config.samples_per_day : observation_step);
    writer.Key("sampleStepDay"); writer.Double(1.0 / config.samples_per_day);
    writer.Key("frameCount"); writer.Int(intervals + 1);
    writer.Key("declaredModelCount"); writer.Uint64(17 * config.populations.size() + 6 * config.edges.size() + has_isolated(config));
    writer.Key("nativeModelCount"); writer.Int(native_model_count);
    writer.Key("couplingCount"); writer.Int(couplings - static_cast<int>(control_couplings));
    writer.Key("steps"); writer.Uint64(steps);
    writer.Key("rawCount"); writer.Uint64(sink.raw_count);
    writer.Key("publicationCount"); writer.Uint64(sink.publication_count);
    writer.Key("generationMs"); writer.Double(elapsed_ms(generated - start));
    writer.Key("loadMs"); writer.Double(elapsed_ms(loaded - generated));
    writer.Key("initializationMs"); writer.Double(elapsed_ms(initialized - loaded));
    writer.Key("simulationMs"); writer.Double(elapsed_ms(simulated - initialized - sink.collection_time));
    writer.Key("collectionMs"); writer.Double(elapsed_ms(sink.collection_time + collected - simulated));
    writer.Key("configuration"); effective.Accept(writer);
    if (reader) {
        writer.Key("observationProvenance"); writer.StartObject();
        writer.Key("profile"); writer.String(profile_name(config.profile).data());
        writer.Key("biomass"); writer.String("qss-state-observer");
        writer.Key("density"); writer.String("qss3-density-gain");
        if (dated_flux) {
            writer.Key("flux"); writer.String("qss3-terminal-flux-gain");
            writer.Key("fluxUnit"); writer.String("kg/j");
            writer.Key("fluxReads"); writer.Uint64(config.edges.size() * (intervals + 1));
        }
        writer.Key("timeConvention"); writer.String("after-physical-closure-inclusive");
        writer.Key("qss3CoreSha256"); writer.String(IRRITATOR_RUNNER_QSS_CORE_SHA256);
        writer.Key("physicalSteps"); writer.Uint64(physical.steps);
        writer.Key("physicalTransitions"); writer.Uint64(physical.transitions);
        writer.Key("controlSteps"); writer.Uint64(reader->control_steps);
        writer.Key("controlTransitions"); writer.Uint64(reader->control_transitions + physical.passive_control_transitions);
        writer.Key("replies"); writer.Uint64(reader->replies);
        writer.Key("controlModelCount"); writer.Int(project.sim.models.ssize() - native_model_count);
        writer.Key("controlCouplingCount"); writer.Uint64(control_couplings);
        writer.Key("hydratedQuantumKg"); writer.StartObject();
        for (const auto& cell : config.populations) {
            writer.Key(cell.id.c_str()); writer.Double(cell.quantum);
        }
        writer.EndObject();
        writer.EndObject();
    }
    writer.Key("nativeInstances"); writer.StartObject();
    for (const auto& cell : config.populations) {
        writer.Key(cell.id.c_str()); writer.String(("root/" + cell.id).c_str());
    }
    for (const auto& edge : config.edges) {
        writer.Key(edge.id.c_str()); writer.String(("root/" + edge.id).c_str());
    }
    writer.EndObject();
    writer.Key("densityGains"); writer.StartObject();
    for (std::size_t i = 0; i < gains.size(); ++i) {
        writer.Key(config.populations[i].id.c_str()); writer.Double(gains[i]);
    }
    writer.EndObject();
    write_grid(writer, sink);
    writer.Key("serializationMs"); writer.Double(elapsed_ms(clock_type::now() - collected));
    writer.EndObject();
    return output_json(result);
}
