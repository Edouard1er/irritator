#include "graph-observations.hpp"
#include <rapidjson/document.h>
#include <rapidjson/stringbuffer.h>
#include <rapidjson/writer.h>

#include <chrono>
#include <iostream>
#include <map>
#include <optional>
#include <set>
#include <vector>
#include "guiers-coupled.hpp"
#include "guiers-economy-native.hpp"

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
    unsigned arrival = 0;
    unsigned net = 0;
    unsigned operation = 0;
    std::vector<irt::model_id> stages;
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

unsigned index(const Value& object, const char* key, unsigned limit)
{
    const auto& value = field(object, key);
    if (!value.IsUint() || value.GetUint() >= limit)
        throw std::invalid_argument(std::string("Invalid fishing index: ") + key);
    return value.GetUint();
}

void configure_net(irt::hierarchical_state_machine& hsm, bool coupled)
{
    using machine = irt::hierarchical_state_machine;
    using port = machine::variable;
    constexpr machine::state_id root = 0, ready = 1, immersed = 2,
                                active = 3, retained = 4, removed = 5;
    require_native(hsm.set_state(root, machine::invalid_state_id, ready),
                   "INITIALIZATION_ERROR", "Initialize fishing states");
    require_native(hsm.set_state(ready, root), "INITIALIZATION_ERROR", "Configure undeployed net");
    require_native(hsm.set_state(immersed, root, active), "INITIALIZATION_ERROR", "Configure immersion");
    require_native(hsm.set_state(active, immersed), "INITIALIZATION_ERROR", "Configure active net");
    require_native(hsm.set_state(retained, immersed), "INITIALIZATION_ERROR", "Configure retained net");
    require_native(hsm.set_state(removed, root), "INITIALIZATION_ERROR", "Configure removed net");
    auto transition = [&](machine::state_id from, machine::state_id to,
                          unsigned operation, port output) {
        auto& state = hsm.states[from];
        const auto mask = static_cast<irt::u8>(0b1000u >> operation);
        state.condition.set(mask, mask);
        state.if_transition = to;
        state.if_action.set_output(output, coupled && operation == 2 ? 0.f : 1.f);
    };
    transition(ready, immersed, 0, port::port_0);
    transition(removed, immersed, 0, port::port_0);
    transition(active, retained, 1, port::port_1);
    transition(retained, retained, 1, port::port_1);
    transition(immersed, removed, 2, port::port_2);
}

guiers_coupled::configuration ecology_configuration(const Value& request, unsigned nets, double end)
{
    const auto& input = field(request, "ecology");
    guiers_coupled::configuration config{
        number(input, "quantumDensity", 0.001, 0.1),
        number(input, "sampleStepDay", 0.001, 1.)};
    const auto& cells = field(input, "cells");
    const auto& edges = field(input, "edges");
    const auto& shares = field(input, "shares");
    if (!cells.IsArray() || cells.Empty() || cells.Size() > 449 ||
        !edges.IsArray() || edges.Size() > 679 || !shares.IsArray() || shares.Size() > 1000)
        throw std::invalid_argument("Invalid coupled topology dimensions");
    if (input.HasMember("observationDays")) {
        const auto& dates = input["observationDays"];
        if (!dates.IsArray() || dates.Size() > 32)
            throw std::invalid_argument("Invalid additional observation dates");
        double previous = -1.;
        for (const auto& date : dates.GetArray()) {
            if (!date.IsNumber() || !std::isfinite(date.GetDouble()) ||
                date.GetDouble() <= previous || date.GetDouble() < 0. || date.GetDouble() > end)
                throw std::invalid_argument("Invalid additional observation date");
            previous = date.GetDouble();
            config.observation_days.push_back(previous);
        }
    }
    if (input.HasMember("recovery")) {
        const auto& recovery = input["recovery"];
        const auto boat_count = index(recovery, "boatCount", max_boats + 1);
        const auto& net_boats = field(recovery, "netBoats");
        if (!net_boats.IsArray() || net_boats.Size() != nets)
            throw std::invalid_argument("Invalid native catch beneficiaries");
        config.recovery.emplace(guiers_coupled::recovery_configuration{boat_count, {}});
        for (const auto& boat : net_boats.GetArray()) {
            if (!boat.IsUint() || boat.GetUint() >= boat_count)
                throw std::invalid_argument("Invalid native catch beneficiary index");
            config.recovery->net_boats.push_back(boat.GetUint());
        }
    }
    const auto recovery_columns = config.recovery ? config.recovery->frame_width() : 0;
    if ((std::ceil(end / config.step) + 1. + config.observation_days.size()) *
        (4 + 6 * cells.Size() + edges.Size() + 3 * shares.Size() + recovery_columns) > 1'000'000.)
        throw run_error("OUTPUT_LIMIT", "Coupled grid exceeds its observation budget");
    for (const auto& cell : cells.GetArray())
        config.cells.push_back({number(cell, "areaKm2", 4e-6, 1e4),
                                number(cell, "initialBiomassKg", 0., 1e9)});
    std::set<std::pair<unsigned, unsigned>> seen;
    for (const auto& edge : edges.GetArray()) {
        const auto from = index(edge, "from", cells.Size());
        const auto to = index(edge, "to", cells.Size());
        if (from >= to || !seen.emplace(from, to).second)
            throw std::invalid_argument("Unexpected coupled interface endpoints");
        config.edges.push_back({from, to, number(edge, "conductance", 0., 1e3)});
    }
    seen.clear();
    for (const auto& share : shares.GetArray()) {
        const auto net = index(share, "net", nets);
        const auto cell = index(share, "cell", cells.Size());
        if (!seen.emplace(net, cell).second)
            throw std::invalid_argument("Repeated coupled net and cell");
        config.shares.push_back({net, cell, number(share, "lengthKm", 1e-9, 100.),
                                 number(share, "beta", 0., 1.)});
    }
    return config;
}

guiers_economy::settings economy_configuration(const Value& input, unsigned boats, double end)
{
    guiers_economy::settings config;
    const auto& tariffs = field(input, "tariffs");
    const auto& reads = field(input, "observationDays");
    const auto& detailed = field(input, "detailed");
    if (number(input, "schemaVersion", 1., 1.) != 1. || !tariffs.IsArray() || tariffs.Size() != boats ||
        !reads.IsArray() || reads.Size() > 32 || !detailed.IsBool())
        throw std::invalid_argument("Invalid native economy configuration");
    for (const auto& tariff : tariffs.GetArray()) {
        const auto& hourly = field(tariff, "hourly");
        if (!hourly.IsBool()) throw std::invalid_argument("Invalid native navigation tariff");
        config.boats.push_back({number(tariff, "initial", 0., 1e12), number(tariff, "price", 0., 1e12),
            number(tariff, "fraction", 0., 1.), number(tariff, "fuelPrice", 0., 1e12),
            number(tariff, "rate", 0., 1e6), number(tariff, "tripCost", 0., 1e12), hourly.GetBool()});
    }
    double previous = -1.;
    for (const auto& date : reads.GetArray()) {
        if (!date.IsNumber() || !std::isfinite(date.GetDouble()) || date.GetDouble() <= previous ||
            date.GetDouble() < 0. || date.GetDouble() > end)
            throw std::invalid_argument("Invalid economic observation date");
        previous = date.GetDouble();
        config.reads.push_back(previous);
    }
    config.detailed = detailed.GetBool();
    return config;
}

std::vector<guiers_economy::operation> economic_operations(
    const Value& metadata, const Value& trips, const std::vector<itinerary>& fleet,
    const guiers_coupled::graph& ecology, const guiers_coupled::recovery_configuration& recovery)
{
    using guiers_economy::kind;
    std::vector<guiers_economy::operation> operations;
    if (!metadata.IsArray() || metadata.Size() != fleet.size())
        throw std::invalid_argument("Invalid native economy trip identities");
    for (unsigned i = 0; i < fleet.size(); ++i) {
        const auto& trip = fleet[i];
        const auto boat = index(metadata[i], "boat", recovery.boat_count);
        const auto order = index(metadata[i], "order", metadata.Size());
        const auto& returning = field(metadata[i], "baseReturn");
        if (boat != recovery.net_boats[trip.net] || !returning.IsBool())
            throw std::invalid_argument("Invalid economic beneficiary or return");
        double day = trip.start;
        operations.push_back({kind::departure, day, boat, i, 0, trip.net, trip.stages.front()});
        for (unsigned s = 0; s < trip.stages.size(); ++s) {
            if (s > 0) {
                const double previous = day;
                day += trip.delays[s - 1];
                const auto& stage = trips[i]["stages"][s - 1];
                if (stage.HasMember("lengthM"))
                    operations.push_back({kind::navigation, day, boat, i, s, trip.net, trip.stages[s],
                        stage["lengthM"].GetDouble() / 1000., (day - previous) * 24.});
            }
            if (s == trip.arrival && trip.operation != 0)
                operations.push_back({kind::recovery, day, boat, i, s, trip.net, ecology.transfer_source(trip.net),
                    0., 0., order});
        }
        if (returning.GetBool())
            operations.push_back({kind::landing, day, boat, i, static_cast<unsigned>(trip.stages.size() - 1),
                trip.net, trip.stages.back()});
    }
    return operations;
}
}

int run_guiers_mobility(const Value& request, bool fishing, bool coupled)
{
    const auto started = clock_type::now();
    const double end = number(request, "endDay", 1e-6, 100.);
    const auto& boats = field(request, fishing ? "trips" : "boats");
    const unsigned nets = fishing ? index(request, "netCount", 101) : 0;
    const unsigned max_trips = fishing ? 300 : max_boats;
    if (number(request, "schemaVersion", 1., 1.) != 1. ||
        !boats.IsArray() || (!fishing && boats.Empty()) || boats.Size() > max_trips)
        throw std::invalid_argument("Invalid mobility version or fleet size");
    unsigned count = boats.Size();
    std::vector<itinerary> fleet;
    for (const auto& boat : boats.GetArray()) {
        const auto start = number(boat, "startDay", 0., end);
        const auto speed = number(boat, "speedKmh", 0.01, 100.);
        const auto& stages = field(boat, "stages");
        if (!stages.IsArray() || stages.Size() > max_models - nets - count)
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
        if (fishing) {
            trip.net = index(boat, "net", nets);
            trip.operation = index(boat, "operation", 3);
            trip.arrival = index(boat, "arrivalStage", stages.Size() + 1);
        }
        fleet.push_back(std::move(trip));
    }
    if (count - boats.Size() > 10000)
        throw run_error("COMPUTATION_LIMIT", "Mobility stage budget exceeded");

    const auto config = coupled ? ecology_configuration(request, nets, end)
                                : guiers_coupled::configuration{};
    std::optional<guiers_economy::settings> economic;
    if (request.HasMember("economy")) {
        if (!config.recovery)
            throw std::invalid_argument("Native economy requires native catch transfers");
        economic.emplace(economy_configuration(request["economy"], config.recovery->boat_count, end));
    }
    const auto added_models = config.model_budget();
    const auto recovery_models = config.recovery ? config.recovery->model_budget(config.shares.size()) : 0;
    const auto recovery_links = config.recovery ? 9 * nets + 7 * config.shares.size() : 0;
    const auto economic_models = economic ?
        1 + 9 * economic->boats.size() + 6 * count + 26 * fleet.size() +
            economic->boats.size() * economic->reads.size() : 0;
    const auto economic_links = economic_models * 3;
    irt::simulation_reserve_definition reserve;
    if (fishing) reserve.hsms = static_cast<int>(nets);
    irt::simulation sim{reserve};
    if (!sim.grow_models_to(count + nets + added_models + recovery_models + economic_models) ||
        !sim.grow_connections_to(count + nets + 3 * added_models + recovery_links + economic_links))
        throw run_error("MEMORY_LIMIT", "Reserve mobility models and links");
    sim.limits.set_bound(0., std::nextafter(end, std::numeric_limits<double>::infinity()));
    std::map<irt::model_id, std::pair<unsigned, unsigned>> watches;
    std::map<irt::model_id, unsigned> net_watches;
    std::vector<irt::model_id> net_ids;
    for (unsigned i = 0; i < nets; ++i) {
        auto& machine = sim.hsms.alloc();
        configure_net(machine, coupled);
        auto& wrapper = sim.alloc<irt::hsm_wrapper>();
        const auto id = sim.get_id(wrapper);
        sim.parameters[id].set_hsm_wrapper(irt::ordinal(sim.hsms.get_id(machine)));
        net_ids.push_back(id);
        net_watches.emplace(id, i);
    }
    for (unsigned boat_index = 0; boat_index < fleet.size(); ++boat_index) {
        auto& trip = fleet[boat_index];
        auto& start = sim.alloc<irt::constant>();
        auto previous = sim.get_id(start);
        if (economic) trip.stages.push_back(previous);
        sim.parameters[previous].set_constant(boat_index + 1., trip.start);
        watches.emplace(previous, std::pair{boat_index, 0U});
        auto arrival = previous;

        for (unsigned i = 0; i < trip.delays.size(); ++i) {
            auto& stage = sim.alloc<irt::queue>();
            const auto id = sim.get_id(stage);
            if (economic) trip.stages.push_back(id);
            sim.parameters[id].set_queue(trip.delays[i]);
            require_native(sim.connect(sim.models.get(previous), 0, irt::get_model(stage), 0),
                           "INITIALIZATION_ERROR", "Connect mobility stage");
            watches.emplace(id, std::pair{boat_index, i + 1});
            if (i + 1 == trip.arrival)
                arrival = id;
            previous = id;
        }
        if (fishing)
            require_native(sim.connect(sim.models.get(arrival), 0,
                                       sim.models.get(net_ids[trip.net]), trip.operation),
                           "INITIALIZATION_ERROR", "Connect arrival to fishing net");
    }
    std::optional<guiers_coupled::graph> ecology;
    if (coupled) ecology.emplace(sim, config, end, net_ids);
    std::optional<guiers_economy::accounts> accounts;
    if (economic) {
        accounts.emplace(sim, *economic, economic_operations(field(request["economy"], "trips"), boats,
            fleet, ecology.value(), config.recovery.value()));
        accounts->reserve_runtime(recovery_models);
    }
    const auto construction_ms = milliseconds(clock_type::now() - started);
    require_native(sim.initialize(), "INITIALIZATION_ERROR", "Initialize mobility fleet");
    if (ecology) ecology->start();
    if (accounts) accounts->start();
    for (const auto& [id, _] : watches)
        require_native(sim.watch(id), "OBSERVATION_ERROR", "Watch mobility output");
    for (const auto& [id, _] : net_watches)
        require_native(sim.watch(id), "OBSERVATION_ERROR", "Watch fishing net output");

    std::vector<emission> emissions;
    emissions.reserve(count);
    std::vector<emission> net_emissions;
    unsigned steps = 0;
    unsigned same_date_steps = 0;
    unsigned maximum_date_steps = 0;
    double previous_date = -1.;
    bool operation_at_date = false;
    clock_type::duration collection{};
    while (sim.next_time() <= end || (ecology && ecology->next_sample() <= end)) {
        if (ecology && ecology->next_sample() < sim.next_time()) {
            ecology->sample(ecology->next_sample());
            continue;
        }
        if (!ecology && ++steps > count + (fishing ? fleet.size() : 0))
            throw run_error("COMPUTATION_LIMIT", "Mobility scheduler budget exceeded");
        if (ecology) {
            const auto date = sim.next_time();
            same_date_steps = date == previous_date ? same_date_steps + 1 : 1;
            maximum_date_steps = std::max(maximum_date_steps, same_date_steps);
            previous_date = date;
            if (ecology->steps >= 500'000 || same_date_steps > 2'000)
                throw run_error("COMPUTATION_LIMIT", "Coupled scheduler budget exceeded at day " + std::to_string(date));
        }
        require_native(sim.run(), "EXECUTION_ERROR", "Advance mobility fleet");
        const auto before_collection = clock_type::now();
        if (ecology && !sim.watched_events().empty()) ++steps;
        for (const auto& event : sim.watched_events()) {
            if (const auto net = net_watches.find(event.mdl); net != net_watches.end()) {
                if (event.port < 0 || event.port >= 3 ||
                    event.value != (coupled && event.port == 2 ? 0. : 1.) ||
                    net_emissions.size() >= fleet.size())
                    throw run_error("OBSERVATION_ERROR", "Invalid fishing net output");
                net_emissions.push_back({event.t, net->second, static_cast<unsigned>(event.port), event.mdl});
                if (ecology) ecology->operation(net->second, static_cast<unsigned>(event.port), event.t);
                operation_at_date = true;
                continue;
            }
            const auto [boat, stage] = watches.at(event.mdl);
            if (event.port != 0 || event.value != boat + 1. || emissions.size() >= count)
                throw run_error("OBSERVATION_ERROR", "Invalid mobility output");
            emissions.push_back({event.t, boat, stage, event.mdl});
        }
        sim.clear_watched_events();
        collection += clock_type::now() - before_collection;
        if (ecology) {
            ecology->step();
            if (accounts) {
                accounts->step();
                if (sim.next_time() > previous_date) accounts->close(previous_date);
            }
            if (sim.next_time() > previous_date &&
                (operation_at_date || ecology->next_sample() == previous_date)) {
                ecology->sample(previous_date);
                operation_at_date = false;
            }
        }
    }
    if (emissions.size() != count)
        throw run_error("OBSERVATION_ERROR", "Missing mobility emissions");
    if (fishing && net_emissions.size() != fleet.size())
        throw std::invalid_argument("A fishing net did not accept its operation");
    if (ecology) ecology->finish();
    if (accounts) accounts->finish();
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
    writer.Key("observation"); writer.String(fishing ? "constant-queue-hsm-output-watch" : "constant-queue-output-watch");
    writer.Key("nativeModels"); writer.Uint(count + nets);
    writer.Key("nativeSteps"); writer.Uint(steps);
    writer.Key("nativeMs"); writer.Double(native_ms);
    writer.Key("collectionMs"); writer.Double(milliseconds(collection));
    auto write_emissions = [&](const char* key, const std::vector<emission>& events) {
        writer.Key(key); writer.StartArray();
        for (const auto& event : events) {
            writer.StartArray();
            writer.Double(event.day);
            writer.Uint(event.boat);
            writer.Uint(event.stage);
            const auto id = std::to_string(irt::ordinal(event.native_id));
            writer.String(id.c_str());
            writer.EndArray();
        }
        writer.EndArray();
    };
    write_emissions("emissions", emissions);
    if (fishing) {
        std::ranges::sort(net_emissions, [](const emission& a, const emission& b) {
            return std::tie(a.day, a.boat, a.stage) < std::tie(b.day, b.boat, b.stage);
        });
        write_emissions("netEmissions", net_emissions);
    }
    if (ecology) {
        ecology->model_count += count + nets;
        ecology->connection_count += count;
        ecology->write(writer);
    }
    if (accounts) {
        writer.Key("economicConstructionMs"); writer.Double(construction_ms);
        writer.Key("maximumDateSteps"); writer.Uint(maximum_date_steps);
        accounts->write(writer);
    }
    writer.EndObject();
    std::cout << output.GetString() << '\n';
    return 0;
}
