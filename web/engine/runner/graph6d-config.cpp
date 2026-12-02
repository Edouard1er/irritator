// Distributed under the Boost Software License, Version 1.0.
#include "graph6d-config.hpp"

#include <rapidjson/document.h>

#include <algorithm>
#include <cmath>
#include <stdexcept>
#include <string>

namespace graph6d {
namespace {
constexpr int max_frames = 10'001;
using json_value = rapidjson::Value;

void check_fields(const json_value& object, std::initializer_list<const char*> names)
{
    if (!object.IsObject() || object.MemberCount() != names.size() ||
        !std::ranges::all_of(names, [&](const char* name) { return object.HasMember(name); }))
        throw std::invalid_argument("Missing or unexpected configured 6D fields");
}

std::string_view read_text(const json_value& value)
{
    if (!value.IsString())
        throw std::invalid_argument("Expected configured 6D string");
    return { value.GetString(), value.GetStringLength() };
}

double read_number(const json_value& value, double min, double max, std::string_view name)
{
    if (!value.IsNumber() || !std::isfinite(value.GetDouble()) ||
        value.GetDouble() < min || value.GetDouble() > max)
        throw std::invalid_argument("Invalid configured 6D value: " + std::string(name));
    const double number = value.GetDouble();
    return number == 0 ? 0.0 : number;
}

template<std::size_t N, class Read>
void read_instances(const json_value& array, const std::string_view (&ids)[N],
                    std::initializer_list<const char*> names, Read read)
{
    if (!array.IsArray() || array.Size() != N)
        throw std::invalid_argument("Unexpected configured 6D instance count");
    std::array<bool, N> seen{};
    for (const auto& entry : array.GetArray()) {
        check_fields(entry, names);
        const auto id = read_text(entry["id"]);
        const auto* found = std::ranges::find(ids, id);
        if (found == std::end(ids))
            throw std::invalid_argument("Unknown configured 6D instance");
        const auto index = static_cast<std::size_t>(found - ids);
        if (seen[index])
            throw std::invalid_argument("Duplicate configured 6D instance " + std::string(id));
        seen[index] = true;
        read(index, entry);
    }
}

graph_configuration read_configuration(const json_value& request, bool pure)
{
    read_number(request["schemaVersion"], 2, 2, "schemaVersion");
    const auto& simulation = request["simulation"];
    check_fields(simulation, { "endDay", "quantumKg", "sampleStepDay" });
    const auto end = read_number(simulation["endDay"], 1, 1000, "endDay");
    if (end != std::floor(end))
        throw std::invalid_argument("Configured 6D horizon must be an integer");
    const auto step = read_number(simulation["sampleStepDay"], 0.1, 1, "sampleStepDay");
    if (step != 0.1 && step != 0.5 && step != 1.0)
        throw std::invalid_argument("Invalid configured 6D restitution step");

    graph_configuration config{};
    config.end_day = static_cast<int>(end);
    config.samples_per_day = static_cast<int>(std::lround(1.0 / step));
    config.quantum = read_number(simulation["quantumKg"], 0.000001, 10'000, "quantumKg");
    if (config.end_day * config.samples_per_day + 1 > max_frames)
        throw std::invalid_argument("Configured 6D observation budget exceeded");
    read_instances(request["populations"], cells,
        { "id", "initialBiomassKg", "areaKm2", "growthPerDay", "capacityDensityKgKm2" },
        [&](std::size_t index, const json_value& entry) {
            auto& cell = config.populations[index];
            cell.biomass = read_number(entry["initialBiomassKg"], 0, 1'000'000, "initialBiomassKg");
            cell.area = read_number(entry["areaKm2"], 0.01, 10'000, "areaKm2");
            cell.growth = read_number(entry["growthPerDay"], 0, 10, "growthPerDay");
            cell.kappa = read_number(entry["capacityDensityKgKm2"], 0.01, 100'000, "capacityDensityKgKm2");
            if (!std::isfinite(1.0 / cell.area) || !std::isfinite(cell.area * cell.kappa) ||
                cell.area * cell.kappa <= 0.0 || (pure && cell.growth != 0.0))
                throw std::invalid_argument("Invalid configured 6D density, capacity or pure growth");
        });
    read_instances(request["edges"], edges, { "id", "conductanceKm2PerDay" },
        [&](std::size_t index, const json_value& entry) {
            config.conductances[index] = read_number(entry["conductanceKm2PerDay"], 0, 100, "conductanceKm2PerDay");
        });
    return config;
}

void write_text(json_writer& writer, std::string_view text)
{
    writer.String(text.data(), static_cast<rapidjson::SizeType>(text.size()));
}
} // namespace

std::pair<std::string_view, graph_configuration> read_request(const rapidjson::Value& request)
{
    check_fields(request, { "schemaVersion", "scenario", "simulation", "populations", "edges" });
    const auto scenario = read_text(request["scenario"]);
    if (scenario != "pure" && scenario != "logistic")
        throw std::invalid_argument("Unknown configured 6D scenario");
    const auto config = read_configuration(request, scenario == "pure");
    return { scenario, config };
}

void write_configuration(json_writer& writer, std::string_view scenario, const hydrated_parameters& effective)
{
    const auto& config = effective.configuration;
    writer.Key("configuration");
    writer.StartObject();
    writer.Key("schemaVersion"); writer.Int(2);
    writer.Key("scenario"); write_text(writer, scenario);
    writer.Key("simulation");
    writer.StartObject();
    writer.Key("endDay"); writer.Int(config.end_day);
    writer.Key("quantumKg"); writer.Double(config.quantum);
    writer.Key("sampleStepDay"); writer.Double(1.0 / config.samples_per_day);
    writer.EndObject();
    writer.Key("populations"); writer.StartArray();
    for (std::size_t i = 0; i < std::size(cells); ++i) {
        const auto& cell = config.populations[i];
        writer.StartObject();
        writer.Key("id"); write_text(writer, cells[i]);
        writer.Key("initialBiomassKg"); writer.Double(cell.biomass);
        writer.Key("areaKm2"); writer.Double(cell.area);
        writer.Key("growthPerDay"); writer.Double(cell.growth);
        writer.Key("capacityDensityKgKm2"); writer.Double(cell.kappa);
        writer.EndObject();
    }
    writer.EndArray();
    writer.Key("edges"); writer.StartArray();
    for (std::size_t i = 0; i < std::size(edges); ++i) {
        writer.StartObject();
        writer.Key("id"); write_text(writer, edges[i]);
        writer.Key("conductanceKm2PerDay"); writer.Double(config.conductances[i]);
        writer.EndObject();
    }
    writer.EndArray();
    writer.EndObject();
    writer.Key("densityGains"); writer.StartObject();
    for (std::size_t i = 0; i < std::size(cells); ++i) {
        writer.Key(cells[i].data(), static_cast<rapidjson::SizeType>(cells[i].size()));
        writer.Double(effective.density_gains[i]);
    }
    writer.EndObject();
}

} // namespace graph6d
