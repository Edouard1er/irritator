#include "guiers-anticipation.hpp"

#include <iostream>

namespace {
using namespace guiers_anticipation;

// Execute the production prototype bag by bag. The full runner fixtures
// separately exercise wrapper cloning, scenario budgets and decisions.
void verify_exchange(unsigned program, const std::array<double, 9>& expected)
{
    irt::simulation parent;
    protocol(parent.grow_models_to(8), "Allocate test parent");
    parent.limits.set_bound(0., 3.);
    plan configuration;
    configuration.horizon = 2;
    configuration.model = representation::redistribution;
    configuration.exchange = redistribution{.25, "RED2 / RED3"};
    configuration.mixed = true;
    configuration.order = {program};
    configuration.fractions = {fraction{.8, "RED3"}, fraction{.2, "RED3"}};
    experiment prospective(parent, configuration);
    auto& resource = *parent.sims.begin();
    auto& child = resource.sim;

    const std::array factor_values_ordered{double(program), 10., 30.};
    protocol(resource.factors.size() == factor_values_ordered.size(), "Unexpected prospective factors in probe");
    unsigned i = 0;
    for (const auto factor : resource.factors) {
        child.parameters[resource.factors.get<model_id>(factor)].reals[0] =
            factor_values_ordered[i];
        ++i;
    }
    std::array<model_id, 9> observed;
    protocol(resource.selections.size() == observed.size(), "Unexpected prospective observations in probe");
    i = 0;
    for (const auto selection : resource.selections)
        observed[i++] = resource.selections.get<model_id>(selection);

    constexpr std::array names{"capture1", "postCatchA", "postCatchB", "transferToA",
                               "stockForNextA", "stockForNextB", "capture2", "finalA", "finalB"};
    require_native(child.initialize(), "INITIALIZATION_ERROR", "Initialize RED prototype");
    std::array<unsigned, names.size()> seen{};
    double previous_time = -1.;
    unsigned bag = 0, microstep = 0;
    while (!child.current_time_expired()) {
        protocol(++bag <= configuration.budget, "RED prototype exceeds bag budget");
        require_native(child.run(), "EXECUTION_ERROR", "Step RED prototype");
        if (child.current_time_expired()) break;
        const auto time = child.current_time();
        microstep = time == previous_time ? microstep + 1 : 0;
        previous_time = time;
        for (i = 0; i < observed.size(); ++i) {
            if (seen[i]) continue;
            const auto model = observed[i];
            const auto* state = child.event_states.get(model);
            if (!state || state->rows.empty() || !state->rows.front().processed) continue;
            protocol(time == (i < 6 ? 1. : 2.), "RED observation at unexpected internal date");
            const auto value = irt::get_dyn<irt::event_operator>(child.models.get(model)).value;
            protocol(std::abs(value - expected[i]) <= 1e-7, "RED observation differs from expected value");
            seen[i] = bag;
            std::cout << configuration.name(program) << ' ' << names[i]
                      << " time=" << time << " microstep=" << microstep << " value=" << value << '\n';
        }
    }
    require_native(child.finalize(), "EXECUTION_ERROR", "Finalize RED prototype");
    protocol(std::ranges::all_of(seen, [](unsigned step) { return step != 0; }),
             "Missing RED observation");
    protocol(seen[0] == seen[1] && seen[1] == seen[2] && seen[2] < seen[3] &&
             seen[3] < seen[4] && seen[4] == seen[5] && seen[5] < seen[6] &&
             seen[6] == seen[7] && seen[7] == seen[8], "Invalid RED microstep order");
    std::cout << configuration.name(program) << " bags=" << bag << '\n';
}
}

int main()
{
    try {
        verify_exchange(1, {0., 10., 30., 5., 15., 25., 12., 3., 25.}); // Base–A
        verify_exchange(4, {8., 2., 30., 7., 9., 23., 7.2, 1.8, 23.}); // A–A
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
