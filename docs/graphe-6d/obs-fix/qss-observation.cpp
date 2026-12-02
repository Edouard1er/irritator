// Copyright (c) 2026 INRAE Distributed under the Boost Software License,
// Version 1.0. (See accompanying file LICENSE_1_0.txt or copy at
// http://www.boost.org/LICENSE_1_0.txt)

#include <irritator/core.hpp>
#include <irritator/simulation-player.hpp>

#include <boost/ut.hpp>

#include <array>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <limits>
#include <vector>

namespace {

using namespace boost::ut;
using coefficients = std::array<double, 3>;

void check_sample(irt::raw_sample actual, double t, double age,
                  coefficients polynomial)
{
    const auto [value, slope, quadratic] = polynomial;
    expect(eq(actual.t, t));
    expect(eq(actual.value, value + age * (slope + age * quadratic)));
    expect(eq(actual.slope, slope + 2 * age * quadratic));
    expect(eq(actual.curvature, 2 * quadratic));
}

template<std::size_t Level>
void arithmetic()
{
    irt::abstract_sum<Level, 2> sum;
    irt::abstract_wsum<Level, 2> weighted_sum;
    irt::abstract_multiplier<Level> product;
    irt::abstract_gain<Level> gain;
    constexpr std::array inputs{ 3., 2., 4., -1., 2., 3. };
    for (std::size_t i = 0; i != 2 * Level; ++i) {
        sum.values[i]          = inputs[i];
        weighted_sum.values[i] = inputs[i];
        product.values[i]      = inputs[i];
    }
    weighted_sum.input_coeffs = { 2., -3. };
    gain.k                    = -2.;
    for (std::size_t i = 0; i != Level; ++i)
        gain.value[i] = inputs[2 * i];

    // (3 + 4e + 2e²), (2 - e + 3e²), truncated at the QSS message order.
    for (const double age : { 0., .5 }) {
        const auto check = [age](const auto& atom, coefficients expected) {
            for (std::size_t i = Level; i != expected.size(); ++i)
                expected[i] = 0.;
            check_sample(atom.observation(4 + age, age), 4 + age, age,
                         expected);
        };
        check(sum, { 5., 3., 5. });
        check(weighted_sum, { 0., 11., -5. });
        check(product, { 6., 5., 9. });
        check(gain, { -6., -8., -4. });
    }
}

template<std::size_t Level>
void division()
{
    irt::simulation sim;
    auto& quotient = sim.alloc<irt::abstract_division<Level>>();
    auto& sink     = sim.alloc<irt::abstract_gain<Level>>();
    expect(fatal(sim.connect_dynamics(quotient, 0, sink, 0).has_value()));

    struct quotient_case {
        const char* name;
        coefficients numerator;
        coefficients denominator;
        coefficients expected;
    };
    constexpr std::array cases{
        quotient_case{ "constant", { 6., 4., 2. }, { 2., 0., 0. },
                       { 3., 2., 1. } },
        quotient_case{ "affine", { 6., 4., 2. }, { 2., 1., 0. },
                       { 3., .5, .75 } },
        quotient_case{ "quadratic", { 6., 4., 2. }, { 2., 1., -.5 },
                       { 3., .5, 1.5 } },
        quotient_case{ "near zero", { 6., 4., 2. },
                       { 0x1p-30, 0x1p-31, 0. },
                       { 0x1.8p32, 0x1p30, 0x1.8p30 } },
        quotient_case{ "crosses zero at 0.5", { 6., 4., 2. },
                       { 2., -4., 0. }, { 3., 8., 17. } },
        quotient_case{ "touches zero at 1", { 6., 4., 2. },
                       { 2., -4., 2. }, { 3., 8., 14. } },
    };
    for (const auto& item : cases) {
        const auto& [name, numerator, denominator, polynomial] = item;
        auto expected = polynomial;
        for (std::size_t i = 0; i != Level; ++i) {
            quotient.values[2 * i]     = numerator[i];
            quotient.values[2 * i + 1] = denominator[i];
        }
        for (std::size_t i = Level; i != expected.size(); ++i)
            expected[i] = 0.;
        expect(fatal(quotient.lambda(sim).has_value())) << name;
        const auto message = sim.active_output_messages.back();
        for (std::size_t i = 0; i != expected.size(); ++i)
            expect(eq(message[i], expected[i])) << name;
        std::cout << "H " << Level << ' ' << name << " message " << message[0]
                  << ' ' << message[1] << ' ' << message[2] << '\n';

        // The truncated message remains defined at ages for which the
        // underlying denominator would be zero. It is a local polynomial.
        for (const double age : { 0., .25, .5, .75, 1. }) {
            const auto raw = quotient.observation(2 + age, age);
            check_sample(raw, 2 + age, age, expected);
            std::cout << "H " << Level << ' ' << name << " raw " << age << ' '
                      << raw.value << ' ' << raw.slope << ' ' << raw.curvature
                      << '\n';
        }
    }

    for (const double zero : { 0., -0. }) {
        quotient.values[1] = zero;
        const auto count = sim.active_output_messages.size();
        const auto status = quotient.lambda(sim);
        expect(fatal(!status.has_value()));
        expect(status.error() ==
               irt::error_code(irt::simulation_errc::abstract_division_by_zero_error));
        expect(eq(sim.active_output_messages.size(), count));
        const auto raw = quotient.observation(2.5, .5);
        expect(eq(raw.t, 2.5));
        expect(raw.value == std::numeric_limits<double>::infinity());
        expect(eq(raw.slope, 0.));
        expect(eq(raw.curvature, 0.));
    }
}

struct capture final : irt::observation_sink {
    std::vector<irt::raw_sample>       raw;
    std::vector<irt::resampled_sample> points;

    irt::status consume(const irt::observation_batch& batch) noexcept override
    {
        raw.insert(raw.end(), batch.raws.begin(), batch.raws.end());
        points.insert(points.end(), batch.points.begin(), batch.points.end());
        return irt::success();
    }

    void rewind(const irt::simulation&) noexcept override {}
};

template<typename Source>
void schedule(irt::simulation& sim, Source& source, double t,
              const decltype(Source::value)& polynomial)
{
    source.value  = polynomial;
    auto& model   = irt::get_model(source);
    model.tn      = t;
    sim.sched.reintegrate(model, t);
}

struct step {
    double                           date;
    std::vector<irt::model_id>        imminent;
    std::vector<irt::model_id>        transitions;
    std::vector<irt::output_port_id>  ports;
    std::vector<irt::message>         messages;

    bool operator==(const step&) const = default;
};

std::vector<step> trace(irt::simulation& sim, irt::simulation_player& player)
{
    std::vector<step> steps;
    while (!player.finished()) {
        expect(fatal(player.step_forward().has_value()));
        auto& event = steps.emplace_back();
        event.date  = sim.current_time();
        for (const auto id : sim.immediate_models)
            event.imminent.push_back(id);
        for (const auto type : sim.transitions.types())
            for (const auto id : sim.transitions.models(type))
                event.transitions.push_back(id);
        if (!event.imminent.empty()) {
            for (const auto port : sim.active_output_ports)
                event.ports.push_back(port);
            for (const auto& message : sim.active_output_messages)
                event.messages.push_back(message);
        }
    }
    expect(eq(steps.size(), static_cast<std::size_t>(player.step())));
    return steps;
}

std::vector<irt::message> output(const std::vector<step>& steps,
                                 irt::output_port_id port, char test)
{
    std::vector<irt::message> messages;
    for (const auto& event : steps)
        for (std::size_t i = 0; i != event.ports.size(); ++i)
            if (event.ports[i] == port) {
                const auto& message = event.messages[i];
                std::cout << test << " message " << event.date << ' ' << message[0]
                          << ' ' << message[1] << ' ' << message[2] << '\n';
                messages.push_back(message);
            }
    return messages;
}

void print_observations(char test, const capture& samples)
{
    for (const auto& row : samples.raw)
        std::cout << test << " raw " << row.t << ' ' << row.value << ' '
                  << row.slope << ' ' << row.curvature << '\n';
    for (const auto& row : samples.points)
        std::cout << test << " point " << row.t << ' ' << row.value << '\n';
}

template<std::size_t Level>
void tiny_constant(double operand)
{
    irt::simulation sim;
    sim.limits.set_bound(0, 1.125);
    auto& a        = sim.alloc<irt::abstract_priority<Level, 2>>();
    auto& b        = sim.alloc<irt::abstract_priority<Level, 2>>();
    auto& future   = sim.alloc<irt::abstract_priority<Level, 2>>();
    auto& quotient = sim.alloc<irt::abstract_division<Level>>();
    expect(fatal(sim.connect_dynamics(a, 0, quotient, 0).has_value()));
    expect(fatal(sim.connect_dynamics(b, 0, quotient, 1).has_value()));
    expect(fatal(sim.observe(irt::get_model(quotient), .25).has_value()));
    // The division is a terminal model. Observation is its only consumer.
    capture samples;
    irt::simulation_player player(sim);
    player.set_observation_sink(&samples);
    expect(fatal(player.keep_history(false).has_value()));
    expect(fatal(player.start().has_value()));
    decltype(a.value) constant{};
    constant[0] = operand;
    schedule(sim, a, 0., constant);
    schedule(sim, b, 0., constant);
    schedule(sim, future, 2., {});
    const auto steps = trace(sim, player);
    print_observations(Level == 2 ? '2' : '3', samples);
    expect(fatal(samples.raw.size() >= 2 && !samples.points.empty()));
    expect(eq(steps.back().date, 1.125));
    check_sample(samples.raw[samples.raw.size() - 2], 0., 0., { 1., 0., 0. });
    check_sample(samples.raw.back(), 1.125, 1.125, { 1., 0., 0. });
    for (const auto& point : samples.points)
        expect(eq(point.value, 1.));
}

void finite_message_large_curvature()
{
    // The message and the shifted value are finite even though the doubled
    // quadratic coefficient overflows the raw curvature field.
    irt::simulation sim;
    auto& quotient = sim.alloc<irt::qss3_division>();
    auto& sink     = sim.alloc<irt::qss3_gain>();
    expect(fatal(sim.connect_dynamics(quotient, 0, sink, 0).has_value()));
    quotient.values = { 0x1p-340, 0x1p-340, 0., 0., 0x1p683, 0. };
    expect(fatal(quotient.lambda(sim).has_value()));
    const auto message = sim.active_output_messages.back();
    expect(eq(message[0], 1.));
    expect(eq(message[1], 0.));
    expect(message[2] == 0x1p1023);
    const auto anchor = quotient.observation(0., 0.);
    const auto shifted = quotient.observation(.25, .25);
    std::cout << "edge message " << message[0] << ' ' << message[1] << ' '
              << message[2] << "\nedge raw 0 " << anchor.value << ' '
              << anchor.slope << ' ' << anchor.curvature << "\nedge raw .25 "
              << shifted.value << ' ' << shifted.slope << ' '
              << shifted.curvature << '\n';
    expect(eq(anchor.value, 1.));
    expect(std::isfinite(shifted.value));
}

std::vector<step> discontinuity(capture* samples)
{
    irt::simulation sim;
    sim.limits.set_bound(0, 1.125);
    auto& before = sim.alloc<irt::qss2_priority_2>();
    auto& jump   = sim.alloc<irt::qss2_priority_2>();
    auto& future = sim.alloc<irt::qss2_priority_2>();
    auto& gain   = sim.alloc<irt::qss2_gain>();
    auto& sink   = sim.alloc<irt::qss2_gain>();
    expect(fatal(sim.connect_dynamics(before, 0, gain, 0).has_value()));
    expect(fatal(sim.connect_dynamics(jump, 0, gain, 0).has_value()));
    expect(fatal(sim.connect_dynamics(gain, 0, sink, 0).has_value()));
    if (samples)
        expect(fatal(sim.observe(irt::get_model(gain), .25).has_value()));

    irt::simulation_player player(sim);
    player.set_observation_sink(samples);
    expect(fatal(player.keep_history(false).has_value()));
    expect(fatal(player.start().has_value()));
    schedule(sim, before, 0., { 0., 0. });
    schedule(sim, jump, 1., { 1., -16. });
    schedule(sim, future, 2., { 0., 0. });
    auto steps = trace(sim, player);
    const auto messages = output(steps, gain.y[0], 'G');
    expect(fatal(eq(messages.size(), std::size_t{ 2 })));
    expect(messages[0] == irt::message{ 0., 0., 0. });
    expect(messages[1] == irt::message{ 1., -16., 0. });
    return steps;
}

std::vector<step> finalization(capture* samples)
{
    irt::simulation sim;
    sim.limits.set_bound(0, 2.25);
    auto& a        = sim.alloc<irt::qss3_priority_2>();
    auto& b        = sim.alloc<irt::qss3_priority_2>();
    auto& future   = sim.alloc<irt::qss3_priority_2>();
    auto& relay    = sim.alloc<irt::qss3_gain>();
    auto& quotient = sim.alloc<irt::qss3_division>();
    auto& sink     = sim.alloc<irt::qss3_gain>();
    sim.parameters[sim.models.get_id(irt::get_model(relay))].reals[0] = 2.;
    expect(fatal(sim.connect_dynamics(a, 0, quotient, 0).has_value()));
    expect(fatal(sim.connect_dynamics(b, 0, quotient, 1).has_value()));
    expect(fatal(sim.connect_dynamics(b, 0, relay, 0).has_value()));
    expect(fatal(sim.connect_dynamics(relay, 0, quotient, 1).has_value()));
    expect(fatal(sim.connect_dynamics(quotient, 0, sink, 0).has_value()));
    if (samples)
        expect(fatal(sim.observe(irt::get_model(quotient), .5).has_value()));

    irt::simulation_player player(sim);
    player.set_observation_sink(samples);
    expect(fatal(player.keep_history(false).has_value()));
    expect(fatal(player.start().has_value()));
    schedule(sim, a, 0., { 10., 2., .5 });
    schedule(sim, b, 0., { 2., 0., 0. });
    schedule(sim, future, 3., { 0., 0., 0. });
    auto steps = trace(sim, player);
    const auto messages = output(steps, quotient.y[0], 'I');
    expect(fatal(eq(messages.size(), std::size_t{ 2 })));
    expect(messages[0] == irt::message{ 5., 1., .25 });
    expect(messages[1] == irt::message{ 2.5, .5, .125 });
    return steps;
}

} // namespace

int main()
{
    std::cout << std::setprecision(17);
    "arithmetic observation QSS1"_test = arithmetic<1>;
    "arithmetic observation QSS2"_test = arithmetic<2>;
    "arithmetic observation QSS3"_test = arithmetic<3>;
    "OBS-H division QSS1"_test = division<1>;
    "OBS-H division QSS2"_test = division<2>;
    "OBS-H division QSS3"_test = division<3>;
    "OBS-H constant terminal QSS2, square underflow"_test = [] {
        tiny_constant<2>(0x1p-600);
    };
    "OBS-H constant terminal QSS3, cube underflow"_test = [] {
        tiny_constant<3>(0x1p-400);
    };
    "OBS-H finite message, overflow in raw conversion"_test =
      finite_message_large_curvature;

    "OBS-G QSS2 discontinuity and OBS-J step trace"_test = [] {
        capture samples;
        const auto observed = discontinuity(&samples);
        expect(observed == discontinuity(nullptr));
        print_observations('G', samples);

        // The left limit was observed before the transition. The right
        // state at the same date becomes the anchor of the resampler.
        const auto before = std::ranges::find(samples.raw, 1., &irt::raw_sample::t);
        expect(fatal(before != samples.raw.end()));
        check_sample(*before, 1., 0., { 0., 0., 0. });
        expect(fatal(samples.raw.size() >= 2));
        check_sample(samples.raw[samples.raw.size() - 2], 1., 0.,
                     { 1., -16., 0. });
        check_sample(samples.raw.back(), 1.125, .125, { 1., -16., 0. });
        expect(eq(samples.points.size(), std::size_t{ 6 }));
        for (std::size_t i = 0; i != 5; ++i) {
            const auto u = i * .25;
            const auto hermite = u * u * (19. - 18. * u);
            const auto point = std::ranges::find(samples.points, u,
                                                 &irt::resampled_sample::t);
            expect(point != samples.points.end());
            if (point != samples.points.end())
                expect(eq(point->value, hermite));
        }
        expect(eq(samples.points.back().t, 1.125));
        expect(eq(samples.points.back().value, -1.));
    };

    "OBS-I QSS3 finalization and OBS-J step trace"_test = [] {
        capture samples;
        const auto observed = finalization(&samples);
        expect(observed == finalization(nullptr));
        print_observations('I', samples);
        expect(fatal(samples.raw.size() >= 4));
        check_sample(samples.raw[samples.raw.size() - 2], 0., 0.,
                     { 2.5, .5, .125 });
        check_sample(samples.raw.back(), 2.25, 2.25, { 2.5, .5, .125 });
        expect(eq(samples.points.size(), std::size_t{ 6 }));
        expect(eq(samples.points.front().t, 0.));
        expect(eq(samples.points.front().value, 2.5));
        expect(eq(samples.points.back().t, 2.25));
        expect(eq(samples.points.back().value, 4.2578125));
    };
}
