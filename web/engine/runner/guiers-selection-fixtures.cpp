#include "guiers-model-selection.hpp"

#include <iostream>
#include <stdexcept>

using namespace guiers_selection;

static void check(bool valid, const char* message)
{
    if (!valid) throw std::runtime_error(message);
}

static forecasts predict(const zone& area)
{
    return {area.predict(0), area.predict(1), area.predict(2)};
}

static void near(const forecasts& actual, const quantities& expected)
{
    for (unsigned i = 0; i < model_count; ++i)
        check(actual[i] && std::abs(*actual[i] - expected[i]) <= score_tolerance_kg, "Unexpected prediction or MAE");
}

int main()
{
    zone a(8., {.8, "fixture"}, "synthetic"), b(6., {.2, "fixture"}, "synthetic");
    scores performance;
    const auto first = predict(a);
    near(first, {8., 8., 8.});
    check(performance.observe(first, 8.).has_value(), "First synthetic complete cycle");
    check(!performance.challengers(0), "SEL1 must retain the initial model");
    a.complete();
    exchange_stocks(a.beliefs[2], b.beliefs[2], .25);
    const auto second = predict(a);
    near(second, {8., 1.6, 7.2});
    for (const auto observed : {1.6, 7.2}) {
        auto paired = performance;
        check(paired.observe(second, observed).has_value(), "Second synthetic complete cycle");
        const bool depletion = observed == 1.6;
        near(paired.means(), depletion ? quantities{3.2, 0., 2.8} : quantities{.4, 2.8, 0.});
        const auto candidates = paired.challengers(0);
        check(candidates.has_value(), "Expected a strict challenger");
        check(std::ranges::min_element(*candidates) - candidates->begin() == (depletion ? 1 : 2),
              "Unexpected best model on synthetic history");
    }
    check(!performance.observe({8., std::nullopt, 7.2}, 0.) &&
          !performance.observe({8., -1., 7.2}, 0.) && performance.count == 1,
          "Invalid paired history must be excluded intact");
    check(performance.observe(second, 0.).has_value() && performance.count == 2, "A completed zero is an observation");
    scores tolerance{{2., 1., 1. + 1e-8}, 2};
    check(!tolerance.challengers(2), "Incumbent within the tolerance band");
    const auto challengers = tolerance.challengers(0);
    check(challengers && (*challengers)[1] == (*challengers)[2], "Canonical tie among better models");
    std::cout << "SEL1 SEL2 SEL3 SEL4 SEL8 SEL11 passed (synthetic observations)\n";
}
