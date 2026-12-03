#include "graph-observations.hpp"
#include <rapidjson/document.h>
#include <rapidjson/stringbuffer.h>
#include <rapidjson/writer.h>

#include <chrono>
#include <iostream>
#include <map>
#include <vector>

namespace {
constexpr unsigned max_boats = 100;
constexpr unsigned max_models = max_boats + 10000;
using rapidjson::Value;
using clock_type = std::chrono::steady_clock;
using graph_native::require_native;
using graph_native::run_error;

const Value& field(const Value& object, const char* key)
{
    if (!object.IsObject() || !object.HasMember(key))
        throw std::invalid_argument(std::string("Missing mobility field: ") + key);
    return object[key];
}

double number(const Value& object, const char* key, double low, double high)
{
    const auto& value = field(object, key);
    if (!value.IsNumber() || !std::isfinite(value.GetDouble()) ||
        value.GetDouble() < low || value.GetDouble() > high)
        throw std::invalid_argument(std::string("Invalid mobility field: ") + key);
    return value.GetDouble();
}

struct itinerary {
    double start;
    std::vector<double> delays;
};

struct emission {
    double day;
    unsigned boat;
    unsigned stage;
    irt::model_id native_id;
};

double milliseconds(clock_type::duration duration)
{
    return std::chrono::duration<double, std::milli>(duration).count();
}
}

int run_guiers_mobility(const Value& request)
{
    const auto started = clock_type::now();
    const double end = number(request, "endDay", 1e-6, 100.);
    const auto& boats = field(request, "boats");
    if (number(request, "schemaVersion", 1., 1.) != 1. ||
        !boats.IsArray() || boats.Empty() || boats.Size() > max_boats)
        throw std::invalid_argument("Invalid mobility version or fleet size");
    unsigned count = boats.Size();
    std::vector<itinerary> fleet;
    for (const auto& boat : boats.GetArray()) {
        const auto start = number(boat, "startDay", 0., end);
        const auto speed = number(boat, "speedKmh", 0.01, 100.);
        const auto& stages = field(boat, "stages");
        if (!stages.IsArray() || stages.Size() > max_models - count)
            throw run_error("COMPUTATION_LIMIT", "Mobility stage budget exceeded");
        count += stages.Size();
        itinerary trip{start, {}};
        auto planned = start;
        for (const auto& stage : stages.GetArray()) {
            double delay;
            if (stage.IsObject() && stage.MemberCount() == 1 && stage.HasMember("waitDay"))
                delay = number(stage, "waitDay", 1e-12, 100.);
            else if (stage.IsObject() && stage.MemberCount() == 1)
                delay = number(stage, "lengthM", 1e-6, 1e6) / (24000. * speed);
            else
                throw std::invalid_argument("Invalid mobility stage");
            const auto deadline = planned + delay;
            if (deadline <= planned || deadline > end)
                throw std::invalid_argument("Mobility stage outside the horizon");
            planned = deadline;
            trip.delays.push_back(delay);
        }
        fleet.push_back(std::move(trip));
    }
    if (count - boats.Size() > 10000)
        throw run_error("COMPUTATION_LIMIT", "Mobility stage budget exceeded");

    irt::simulation sim;
    if (!sim.grow_models_to(count) || !sim.grow_connections_to(count))
        throw run_error("MEMORY_LIMIT", "Reserve mobility models and links");
    sim.limits.set_bound(0., std::nextafter(end, std::numeric_limits<double>::infinity()));
    std::map<irt::model_id, std::pair<unsigned, unsigned>> watches;
    for (unsigned boat_index = 0; boat_index < fleet.size(); ++boat_index) {
        const auto& trip = fleet[boat_index];
        auto& start = sim.alloc<irt::constant>();
        auto previous = sim.get_id(start);
        sim.parameters[previous].set_constant(boat_index + 1., trip.start);
        watches.emplace(previous, std::pair{boat_index, 0U});

        for (unsigned i = 0; i < trip.delays.size(); ++i) {
            auto& stage = sim.alloc<irt::queue>();
            const auto id = sim.get_id(stage);
            sim.parameters[id].set_queue(trip.delays[i]);
            require_native(sim.connect(sim.models.get(previous), 0, irt::get_model(stage), 0),
                           "INITIALIZATION_ERROR", "Connect mobility stage");
            watches.emplace(id, std::pair{boat_index, i + 1});
            previous = id;
        }
    }
    require_native(sim.initialize(), "INITIALIZATION_ERROR", "Initialize mobility fleet");
    for (const auto& [id, _] : watches)
        require_native(sim.watch(id), "OBSERVATION_ERROR", "Watch mobility output");

    std::vector<emission> emissions;
    emissions.reserve(count);
    unsigned steps = 0;
    clock_type::duration collection{};
    while (sim.next_time() <= end) {
        if (++steps > count)
            throw run_error("COMPUTATION_LIMIT", "Mobility scheduler budget exceeded");
        require_native(sim.run(), "EXECUTION_ERROR", "Advance mobility fleet");
        const auto before_collection = clock_type::now();
        for (const auto& event : sim.watched_events()) {
            const auto [boat, stage] = watches.at(event.mdl);
            if (event.port != 0 || event.value != boat + 1. || emissions.size() >= count)
                throw run_error("OBSERVATION_ERROR", "Invalid mobility output");
            emissions.push_back({event.t, boat, stage, event.mdl});
        }
        sim.clear_watched_events();
        collection += clock_type::now() - before_collection;
    }
    if (emissions.size() != count)
        throw run_error("OBSERVATION_ERROR", "Missing mobility emissions");
    require_native(sim.finalize(), "EXECUTION_ERROR", "Finalize mobility fleet");
    const auto native_ms = milliseconds(clock_type::now() - started);
    std::ranges::sort(emissions, [](const emission& a, const emission& b) {
        return std::tie(a.day, a.boat, a.stage) < std::tie(b.day, b.boat, b.stage);
    });

    rapidjson::StringBuffer output;
    rapidjson::Writer<rapidjson::StringBuffer> writer(output);
    writer.StartObject();
    writer.Key("schemaVersion"); writer.Uint(1);
    writer.Key("source"); writer.String("irritator-native");
    writer.Key("observation"); writer.String("constant-queue-output-watch");
    writer.Key("nativeModels"); writer.Uint(count);
    writer.Key("nativeSteps"); writer.Uint(steps);
    writer.Key("nativeMs"); writer.Double(native_ms);
    writer.Key("collectionMs"); writer.Double(milliseconds(collection));
    writer.Key("emissions"); writer.StartArray();
    for (const auto& event : emissions) {
        writer.StartArray();
        writer.Double(event.day);
        writer.Uint(event.boat);
        writer.Uint(event.stage);
        const auto id = std::to_string(irt::ordinal(event.native_id));
        writer.String(id.c_str());
        writer.EndArray();
    }
    writer.EndArray();
    writer.EndObject();
    std::cout << output.GetString() << '\n';
    return 0;
}
