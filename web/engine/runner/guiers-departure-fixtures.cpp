#include "guiers-departure.hpp"
#include "guiers-economy-native.hpp"

#include <rapidjson/stringbuffer.h>
#include <rapidjson/writer.h>

#include <iostream>

namespace {
using namespace guiers_departure;
using guiers_economy::kind;

struct scenario {
    unsigned boat = 0;
    double day = 1., fishing_kg = 0., distance_km = 24., hours = 4.;
    estimate expected{basis::distance, 1000., .35, 24., 4., 1000., "synthetic-DF"};
    double minimum = 0.;
    bool boat_available = true, net_available = true, allowed = true, missing = false, dry = false;
};

void run(std::string_view name, bool reverse)
{
    auto rule = policy::cash;
    guiers_economy::settings config{{{20000., 1500., 1., 1000., .35, 1000., false}}, {}};
    std::vector<scenario> rows(1);
    auto& tariff = config.boats[0];
    auto& first = rows[0];
    if (name == "DF0" || name == "DF9-historical") {
        rule = policy::historical;
        tariff.initial = 5000.;
        first.allowed = name == "DF0";
    } else if (name == "DF2" || name == "DF12") tariff.initial = 5000.;
    else if (name == "DF3" || name == "DF3-below") {
        tariff.initial = name == "DF3" ? 9400. : std::nextafter(9400., 0.);
    } else if (name == "DF4") {
        tariff.initial = 10000.;
        first.minimum = 1000.;
    } else if (name == "DF5") {
        tariff.rate = 0.;
        first.expected.mode = basis::unpowered;
        first.expected.rate = 0.;
    } else if (name == "DF6") {
        rows.resize(3);
        rows[1].day = 2.;
        rows[2].day = 3.;
    } else if (name == "DF7" || name == "DF8" || name == "DF14") {
        tariff.initial = 5000.;
        tariff.rate = 0.;
        tariff.trip_cost = 0.;
        const bool future_sale = name == "DF8";
        const bool same_date = name == "DF14";
        auto selling = first;
        selling.expected = {basis::unpowered, 0., 0., 0., 0., 0., "synthetic-DF-sale"};
        selling.fishing_kg = 5.;
        auto departure = first;
        departure.day = future_sale ? 1. : same_date ? 1.75 : 2.;
        departure.dry = same_date;
        selling.day = future_sale ? 2. : 1.;
        rows = future_sale ? std::vector{departure, selling} : std::vector{selling, departure};
    } else if (name == "DF9") first.allowed = false;
    else if (name == "DF10") first.net_available = false;
    else if (name == "DF10-boat") first.boat_available = false;
    else if (name == "DF11") {
        auto other = tariff;
        other.initial = 5000.;
        config.boats.push_back(other);
        auto second = first;
        second.boat = 1;
        rows.push_back(second);
    } else if (name == "DF13") first.missing = true;
    else if (name == "DF13-invalid") first.fishing_kg = -1.;
    else if (name == "DF15") {
        first.expected.mode = basis::duration;
        first.expected.rate = 2.1;
        tariff.hourly = true;
        tariff.rate = 2.1;
        first.hours = 5.;
    } else if (name != "DF1") throw std::invalid_argument("Unknown decision fixture");

    irt::simulation sim;
    if (!sim.grow_models_to(512) || !sim.grow_connections_to(1024))
        throw std::runtime_error("Cannot reserve departure fixture");
    sim.limits.set_bound(0., 5.);
    auto wire = [&](model_id source, model_id target) {
        require_native(sim.connect(sim.models.get(source), 0, sim.models.get(target), 0),
                       "INITIALIZATION_ERROR", "Connect fixture");
    };
    decisions composed(sim, rule);
    std::vector<model_id> openings;
    std::vector<unsigned> predecessors(rows.size(), guiers_economy::unconditional);
    std::vector<unsigned> last(config.boats.size(), guiers_economy::unconditional);
    std::vector<guiers_economy::operation> posts;
    std::map<model_id, unsigned> departures;
    const auto sink = sim.get_id(sim.alloc<irt::counter>());
    auto pulse = [&](double value, double date) {
        const auto id = sim.get_id(sim.alloc<irt::constant>());
        sim.parameters[id].set_constant(value, date);
        return id;
    };
    for (unsigned i = 0; i < rows.size(); ++i) {
        const auto& row = rows[i];
        const auto suffix = std::to_string(i);
        predecessors[i] = last[row.boat];
        last[row.boat] = i;
        const auto id = composed.add({"D" + suffix, "C" + std::to_string(row.boat), "P" + suffix,
            row.day, row.minimum, row.expected, row.boat_available, row.net_available, row.allowed},
            config.boats[row.boat].initial, predecessors[i] != guiers_economy::unconditional);
        openings.push_back(composed.authorized(id));
    }
    for (unsigned j = 0; j < rows.size(); ++j) {
        const unsigned i = reverse ? static_cast<unsigned>(rows.size() - j - 1) : j;
        const auto& row = rows[i];
        const auto departure = composed.departure(i, pulse(i + 1., row.day));
        wire(departure, sink);
        departures.emplace(departure, i);
        if (row.dry) continue;
        auto after = [&](double delay, double value) {
            const auto queue = sim.get_id(sim.alloc<irt::queue>());
            sim.parameters[queue].set_queue(delay);
            wire(departure, queue);
            const auto output = sim.get_id(sim.alloc<irt::event_operator>());
            sim.parameters[output].integers[1] = 2;
            sim.parameters[output].reals[0] = value;
            require_native(sim.connect(sim.models.get(queue), 0, sim.models.get(output), 1),
                           "INITIALIZATION_ERROR", "Connect fixture activity");
            return output;
        };
        posts.push_back({kind::departure, row.day, row.boat, i, 0, row.boat, departure, 0., 0., 0, i});
        posts.push_back({kind::navigation, row.day + .25, row.boat, i, 1, row.boat,
            after(row.missing ? 10. : .25, 1.), row.distance_km, row.hours, 0, i});
        posts.push_back({kind::recovery, row.day + .5, row.boat, i, 2, i,
            after(.5, row.fishing_kg), 0., 0., 0, i});
        posts.push_back({kind::landing, row.day + .75, row.boat, i, 3, row.boat,
            after(.75, 1.), 0., 0., 0, i});
    }
    guiers_economy::accounts ledger(sim, config, std::move(posts), openings);
    for (unsigned i = 0; i < rows.size(); ++i)
        if (predecessors[i] != guiers_economy::unconditional)
            composed.follow(i, predecessors[i], ledger.completion(predecessors[i]));

    require_native(sim.initialize(), "INITIALIZATION_ERROR", "Initialize departure fixture");
    composed.start();
    ledger.start();
    std::map<irt::output_port_id, unsigned> ports;
    for (const auto& [id, index] : departures)
        ports.emplace(irt::get_dyn<irt::event_operator>(sim.models.get(id)).y[0], index);
    struct activation { unsigned index, step; double day; };
    std::vector<activation> activations;
    double previous = -1.;
    unsigned step = 0, maximum = 0;
    while (sim.next_time() < 5.) {
        const auto day = sim.next_time();
        step = day == previous ? step + 1 : 1;
        previous = day;
        maximum = std::max(maximum, step);
        if (step >= 128) throw std::runtime_error("Fixture microstep limit");
        require_native(sim.run(), "EXECUTION_ERROR", "Run departure fixture");
        composed.step(step, [&](unsigned i, bool allowed) {
            if (!rows[i].dry) ledger.verdict(i, allowed);
        });
        ledger.step();
        for (const auto port : sim.active_output_ports)
            if (const auto found = ports.find(port); found != ports.end())
                activations.push_back({found->second, step, day});
        if (sim.next_time() > day) {
            ledger.close(day);
            composed.close(day);
        }
    }
    ledger.finish();
    composed.finish();
    rapidjson::StringBuffer buffer;
    rapidjson::Writer<rapidjson::StringBuffer> writer(buffer);
    writer.StartObject();
    writer.Key("maximumDateSteps"); writer.Uint(maximum);
    writer.Key("activations"); writer.StartArray();
    for (const auto& item : activations) {
        writer.StartArray(); writer.Uint(item.index); writer.Double(item.day); writer.Uint(item.step); writer.EndArray();
    }
    writer.EndArray();
    composed.write(writer);
    ledger.write(writer);
    writer.EndObject();
    std::cout << buffer.GetString() << '\n';
}
}

int main(int argc, char** argv)
{
    if (argc < 2) return 2;
    try {
        run(argv[1], argc > 2 && std::string_view(argv[2]) == "reverse");
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
