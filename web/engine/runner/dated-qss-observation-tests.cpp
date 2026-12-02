// Distributed under the Boost Software License, Version 1.0.
#include "dated-qss-observation.hpp"

#include <array>
#include <bit>
#include <iostream>

namespace {
using graph_native::dated_qss_observation;
using graph_native::run_error;
using graph_native::require_native;
using qss = irt::qss3_integrator;
constexpr double end = 2.;
const double after_end = std::nextafter(end, std::numeric_limits<double>::infinity());

void require(bool condition, const char* message)
{
    if (!condition)
        throw std::runtime_error(message);
}

void check(const irt::status& status)
{
    require_native(status, "TEST_ERROR", "Advance or wire native test");
}

template<class Function>
void expect_error(const char* code, Function test)
{
    try {
        test();
    } catch (const run_error& e) {
        require(std::string_view(e.code) == code, "Unexpected native error");
        return;
    }
    throw std::runtime_error("Expected native error");
}

struct model_fixture {
    irt::simulation sim;
    irt::model_id integrator;
    irt::model_id beyond;

    model_fixture()
    {
        auto& x = sim.alloc<qss>();
        integrator = sim.get_id(x);
        sim.parameters[integrator].set_integrator(4., 1000.);
        wire(x, 0, sim.alloc<irt::counter>(), 0);
        auto& start = tag(clock(0., 1.), 2., 3.);
        auto& first = tag(clock(1., 2.), 4., 6.);
        auto& second = gain(first, 2.);
        auto& third = gain(second, 2.);
        for (auto& derivative : {std::ref(start), std::ref(first)})
            wire(derivative.get(), 0, x, 0);
        wire(second, 0, x, 0);
        wire(third, 0, x, 0);
        // The reset reaches the integrator after the same-date derivative
        // changes and the end-date reset is simultaneous with a derivative.
        wire(gain(third, 1.), 0, x, 1);
        wire(clock(end, 20.), 0, x, 1);
        wire(clock(end, 1.), 0, x, 0);
        auto& late = clock(after_end, 99.);
        beyond = sim.get_id(late);
        wire(late, 0, x, 1);
        sim.limits.set_bound(0., after_end);
    }

    template<class A, class B>
    void wire(A& source, int out, B& target, int in)
    {
        check(sim.connect(irt::get_model(source), out, irt::get_model(target), in));
    }

    irt::constant& clock(double date, double value)
    {
        auto& result = sim.alloc<irt::constant>();
        sim.parameters[sim.get_id(result)].set_constant(value, date);
        return result;
    }

    irt::event_tag& tag(irt::constant& source, double second, double third)
    {
        auto& result = sim.alloc<irt::event_tag>();
        auto& p = sim.parameters[sim.get_id(result)];
        p.reals[0] = second;
        p.reals[1] = third;
        wire(source, 0, result, 0);
        return result;
    }

    template<class Source>
    irt::qss3_gain& gain(Source& source, double multiplier)
    {
        auto& result = sim.alloc<irt::qss3_gain>();
        sim.parameters[sim.get_id(result)].set_gain(multiplier);
        wire(source, 0, result, 0);
        return result;
    }
};

struct trace {
    std::vector<std::uint64_t> physical;
    std::vector<double> values;

    void push(double value) { physical.push_back(std::bit_cast<std::uint64_t>(value)); }
};

trace run(std::span<const double> dates)
{
    model_fixture fixture;
    auto& sim = fixture.sim;
    const auto original_models = sim.models.size();
    std::vector<irt::output_port_id> physical_ports;
    for (const auto& port : sim.output_ports)
        physical_ports.push_back(sim.output_ports.get_id(port));

    dated_qss_observation reader(sim, end);
    if (!dates.empty())
        reader.attach(std::array{fixture.integrator});
    check(sim.initialize());
    if (!dates.empty()) {
        reader.bind();
        expect_error("OBSERVATION_ERROR", [&] { reader.read(0., 10); });
        expect_error("OBSERVATION_ERROR", [&] { reader.read(after_end, 10); });
    }

    trace result;
    const auto& integrator = sim.models.get(fixture.integrator);
    const auto& x = irt::get_dyn<qss>(integrator);
    const auto read_state = [&] {
        return std::array{x.X, x.q, x.u, x.mu, x.pu, x.mq, x.pq, x.dQ,
                          x.sigma, x.physical_origin, x.physical_deadline, integrator.tn};
    };
    const auto close = [&](double date) {
        for (int steps = 0; sim.next_time() <= date; ++steps) {
            require(steps < 100, "Physical microsteps did not close");
            check(sim.run());
            result.push(sim.current_time());
            for (const auto type : sim.transitions.types())
                for (const auto id : sim.transitions.models(type))
                    if (irt::get_index(id) < original_models)
                        result.physical.push_back(irt::ordinal(id));
            for (std::size_t i = 0; i < sim.active_output_ports.size(); ++i) {
                const auto port = sim.active_output_ports[i];
                if (std::ranges::find(physical_ports, port) != physical_ports.end()) {
                    result.physical.push_back(irt::ordinal(port));
                    for (const auto value : sim.active_output_messages[i])
                        result.push(value);
                }
            }
            for (const auto value : read_state())
                result.push(value);
        }
    };
    for (const auto date : dates) {
        close(date);
        const auto state = read_state();
        reader.read(date, 10);
        require(state == read_state(), "Reading changed the physical polynomial or deadline");
        require(reader.value(0) == x.observation(date, 0.).value, "Reading differs from native polynomial");
        result.values.push_back(reader.value(0));
    }
    close(end);
    require(sim.next_time() == after_end && sim.models.get(fixture.beyond).tn == after_end,
            "A physical event strictly beyond the horizon was executed");
    require(reader.replies == dates.size() && reader.control_steps == 5 * dates.size(),
            "Incorrect observation counts");
    return result;
}

void failed_reads()
{
    {
        model_fixture fixture;
        dated_qss_observation reader(fixture.sim, end);
        reader.attach(std::array{fixture.integrator});
        check(fixture.sim.initialize());
        reader.bind();
        while (fixture.sim.next_time() == 0.)
            check(fixture.sim.run());
        expect_error("COMPUTATION_LIMIT", [&] { reader.read(0., 0); });
    }
    {
        model_fixture fixture;
        auto& sim = fixture.sim;
        dated_qss_observation reader(sim, end);
        reader.attach(std::array{fixture.integrator});
        check(sim.initialize());
        reader.bind();
        auto& x = irt::get_dyn<qss>(sim.models.get(fixture.integrator));
        while (sim.next_time() == 0.)
            check(sim.run());
        // Suppress the native integrator reply after a successful connection.
        x.y[1] = irt::undefined<irt::output_port_id>();
        expect_error("OBSERVATION_ERROR", [&] { reader.read(0., 10); });
    }
    {
        model_fixture fixture;
        auto& sim = fixture.sim;
        dated_qss_observation reader(sim, end);
        reader.attach(std::array{fixture.integrator});
        check(sim.initialize());
        reader.bind();
        while (sim.next_time() == 0.)
            check(sim.run());
        reader.read(0., 10);
        // Inject a repeated native ticket into the next request.
        for (const auto& model : sim.models)
            if (model.type == irt::dynamics_type::state_observer)
                sim.event_states.get(sim.models.get_id(model))->next_ticket = 0.;
        expect_error("OBSERVATION_ERROR", [&] { reader.read(.5, 10); });
    }
}
} // namespace

int main()
{
    try {
        const auto baseline = run({});
        const auto coarse = run(std::array{0., 1., 2.});
        const auto fine = run(std::array{0., .5, 1., 1.5, 2.});
        require(baseline.physical == coarse.physical && baseline.physical == fine.physical,
                "Physical traces differ");
        // A reset changes X and preserves the incoming derivative jet.
        require(coarse.values == std::vector{4., 8., 20.} &&
                fine.values == std::vector{4., 4.875, 8., 15., 20.},
                "Unexpected values across reset or interval");
        failed_reads();
        return 0;
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
