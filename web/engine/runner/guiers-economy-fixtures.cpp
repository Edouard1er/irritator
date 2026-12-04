#include "graph-observations.hpp"
#include "guiers-economy-native.hpp"
#include <rapidjson/stringbuffer.h>
#include <rapidjson/writer.h>
#include <iostream>

namespace {
using namespace guiers_economy;
struct event {
    kind type;
    double day, quantity = 0., hours = 0.;
    unsigned boat = 0, net = 0;
};

void run(const std::string_view fixture, bool reverse)
{
    settings config{{{20000., 1500., 1., 1000., .35, 1000., false}}, {}};
    std::vector<event> events;
    if (fixture == "EN0") config.reads = {0., 1., 2.};
    else if (fixture == "EN1" || fixture == "EN3")
        events = {{kind::recovery, .5, 10.}, {kind::landing, 1.}};
    else if (fixture == "EN2")
        events = {{kind::recovery, .5, 3.}, {kind::recovery, 1., 2.}, {kind::landing, 1.5}};
    else if (fixture == "EN4" || fixture == "EN4-hourly" || fixture == "EN14")
        events = {{kind::navigation, 1., 24., 4.}};
    else if (fixture == "EN5" || fixture == "EN12" || fixture == "EN13")
        events = {{kind::departure, .25}, {kind::navigation, .5, 24., 4.},
                  {kind::recovery, .75, 10.}, {kind::landing, 1.}};
    else if (fixture == "EN6" || fixture == "EN6-two-returns" || fixture == "EN7" || fixture == "EN8" || fixture == "EN10")
        events = {{kind::recovery, 1., 3.}, {kind::recovery, 1., 2., 0., 0, 1}, {kind::landing, 1.}};
    else if (fixture == "EN9") {
        config.boats.push_back(config.boats.front());
        events = {{kind::recovery, 1., 3.}, {kind::recovery, 1., 2., 0., 1, 1},
                  {kind::landing, 1.}, {kind::landing, 1., 0., 0., 1, 1}};
    } else if (fixture == "EN11")
        events = {{kind::recovery, .5, 3.}, {kind::landing, 1.},
                  {kind::recovery, 1.5, 2.}, {kind::landing, 2.}};
    else throw std::invalid_argument("Unknown economy fixture");
    if (fixture == "EN3") config.boats[0].fraction = .6;
    if (fixture == "EN4-hourly") {
        config.boats[0].hourly = true;
        config.boats[0].rate = 2.1;
    }
    if (fixture == "EN8") events[0].quantity = events[1].quantity = 0.;
    if (fixture == "EN6-two-returns") events.push_back({kind::landing, 1., 0., 0., 0, 1});
    if (fixture == "EN12") {
        config.boats[0].initial = 0.;
        events.push_back({kind::departure, .625});
    }
    if (fixture == "EN13") {
        config.reads = {.875, 1., 1.25, 1.5};
        events.push_back({kind::departure, 1.75});
    }
    if (fixture == "EN14") config.reads = {.5};

    irt::simulation sim;
    if (!sim.grow_models_to(256) || !sim.grow_connections_to(512))
        throw std::runtime_error("Cannot reserve fixture");
    sim.limits.set_bound(0., 3.);
    auto link = [&](model_id from, model_id to) {
        require_native(sim.connect(sim.models.get(from), 0, sim.models.get(to), 0),
                       "INITIALIZATION_ERROR", "Connect fixture source");
    };
    std::map<unsigned, model_id> recoveries;
    std::vector<operation> operations;
    for (unsigned j = 0; j < events.size(); ++j) {
        const auto i = reverse ? static_cast<unsigned>(events.size() - j - 1) : j;
        const auto& e = events[i];
        const auto source = sim.get_id(sim.alloc<irt::constant>());
        sim.parameters[source].set_constant(e.type == kind::recovery ? e.quantity : 1.,
            fixture == "EN10" && e.type == kind::recovery && e.net == 1 ? 4. : e.day);
        auto out = source;
        if (e.type == kind::recovery) {
            const auto [port, created] = recoveries.try_emplace(e.net, absent);
            if (created) port->second = sim.get_id(sim.alloc<irt::event_tag>());
            // A recovery source always publishes after the operation tag.
            // EN7 changes the depth for opposite nets between the two runs.
            const unsigned depth = fixture == "EN7" && (e.net == static_cast<unsigned>(reverse)) ? 8 : 0;
            for (unsigned d = 0; d < depth; ++d) {
                const auto relay = sim.get_id(sim.alloc<irt::event_tag>());
                link(out, relay);
                out = relay;
            }
            link(out, port->second);
            out = port->second;
        }
        operations.push_back({e.type, e.day, e.boat, i, 0, e.net, out, e.quantity, e.hours});
    }
    accounts ledger(sim, config, std::move(operations));
    require_native(sim.initialize(), "INITIALIZATION_ERROR", "Initialize economic fixture");
    ledger.start();
    unsigned steps = 0, same_day = 0, maximum = 0;
    double previous = -1.;
    while (sim.next_time() < 3.) {
        const auto date = sim.next_time();
        same_day = date == previous ? same_day + 1 : 1;
        previous = date;
        maximum = std::max(maximum, same_day);
        if (++steps > 2000 || same_day >= 128) throw std::runtime_error("Fixture microstep limit");
        require_native(sim.run(), "EXECUTION_ERROR", "Run economic fixture");
        ledger.step();
        if (sim.next_time() > date) ledger.close(date);
    }
    ledger.finish();
    rapidjson::StringBuffer buffer;
    rapidjson::Writer<rapidjson::StringBuffer> writer(buffer);
    writer.StartObject();
    writer.Key("steps"); writer.Uint(steps);
    writer.Key("maximumDateSteps"); writer.Uint(maximum);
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
