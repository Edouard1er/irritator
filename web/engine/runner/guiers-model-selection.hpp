#pragma once

#include "guiers-anticipation.hpp"

namespace guiers_selection {
using namespace guiers_anticipation;
inline constexpr unsigned model_count = std::size(representation_names);
inline constexpr unsigned minimum_observations = 2;
inline constexpr double score_tolerance_kg = 1e-7;
using forecasts = std::array<std::optional<double>, model_count>;
using quantities = std::array<double, model_count>;
using snapshot = std::array<quantities, 2>; // stable zones in the opportunity's order

struct configuration {
    representation initial;
    redistribution exchange;
};

struct scores {
    quantities totals{};
    unsigned count = 0;

    forecasts means() const
    {
        forecasts values;
        if (count)
            for (unsigned i = 0; i < model_count; ++i) values[i] = totals[i] / count;
        return values;
    }

    std::optional<quantities> observe(const forecasts& expected, double observed)
    {
        quantities errors;
        for (unsigned i = 0; i < model_count; ++i) {
            if (!expected[i] || !std::isfinite(*expected[i]) || *expected[i] < 0.) return std::nullopt;
            errors[i] = std::abs(observed - *expected[i]);
            if (!std::isfinite(totals[i] + errors[i])) return std::nullopt;
        }
        for (unsigned i = 0; i < model_count; ++i) totals[i] += errors[i];
        ++count;
        return errors;
    }

    // 8N's selector compares exactly. Map the tolerance band around the global
    // minimum to one score, and retain the incumbent if it is in that band.
    std::optional<quantities> challengers(unsigned current) const
    {
        if (count < minimum_observations) return std::nullopt;
        quantities values;
        std::ranges::transform(totals, values.begin(), [&](double sum) { return sum / count; });
        const auto best = *std::ranges::min_element(values);
        if (values[current] - best <= score_tolerance_kg) return std::nullopt;
        for (auto& value : values)
            if (value - best <= score_tolerance_kg) value = best;
        return values;
    }
};

struct zone {
    quantities beliefs;
    fraction catch_fraction;
    std::string provenance;
    unsigned completed = 0;

    zone(double expected, fraction weight, std::string source)
        : beliefs{expected, expected / weight.eta, expected / weight.eta},
          catch_fraction(std::move(weight)), provenance(std::move(source)) {}

    double predict(unsigned model) const
    {
        return model == 0 ? beliefs[0] : catch_fraction.eta * beliefs[model];
    }

    void complete()
    {
        deplete_stock(beliefs[1], catch_fraction.eta);
        deplete_stock(beliefs[2], catch_fraction.eta);
        ++completed;
    }
};

struct library {
    unsigned active;
    scores performance;
    std::map<std::string, zone> zones;
};
}
