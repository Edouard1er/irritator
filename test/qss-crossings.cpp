// Distributed under the Boost Software License, Version 1.0.
#include <irritator/core.hpp>

#include <iomanip>
#include <iostream>

int main(int argc, char** argv)
{
    constexpr auto infinity = std::numeric_limits<double>::infinity();
    using irt::qss3_integrator;
    if (argc == 2 && std::string_view(argv[1]) == "--crossings") {
        double cubic, quadratic, linear, upper, lower;
        std::cout << std::setprecision(std::numeric_limits<double>::max_digits10);
        while (std::cin >> cubic >> quadratic >> linear >> upper >> lower)
            std::cout << qss3_integrator::outward_crossing(
              cubic, quadratic, linear, upper, lower, infinity) << '\n';
        return !std::cin.eof();
    }

    const auto close = [](double actual, double expected) {
        return std::abs(actual - expected) <= std::abs(expected) * 1e-13;
    };
    const auto check = [&](bool valid, const char* description) {
        if (!valid) std::cerr << description << '\n';
        return valid;
    };
    // Cardano can choose the contact at 1. The first exit is at 2.
    const auto crossing = &qss3_integrator::outward_crossing;
    bool ok = check(close(crossing(1., -4., 5., 2., 1., 1.), 2.), "Upper contact");
    ok &= check(close(crossing(-1., 4., -5., 1., 2., 1.), 2.), "Lower contact");
    ok &= check(crossing(-1., 0., 1., 0., 1., 1.) == 0., "Outward at the origin");
    ok &= check(close(crossing(1., 0., -1., 0., 1., 0.), 1.), "Inward at the origin");
    ok &= check(crossing(0., -1., 2., 1., infinity, 1.) == infinity, "Quadratic contact");
    ok &= check(crossing(1., -3., 3., 1., 1., infinity) == 1., "Stationary inflection");
    ok &= check(close(crossing(1e-9, -1., 1., 1e-20, 1., 0.), 1e-20), "Near the origin");

    qss3_integrator stock;
    const auto day = 0x1p53;
    stock.sigma = 0.;
    stock.physical_schedule(day);
    ok &= check(stock.physical_deadline == day, "Zero delay");
    stock.sigma = 0x1p-10;
    stock.physical_schedule(day);
    ok &= check(stock.physical_deadline == std::nextafter(day, infinity), "Absorbed positive delay");
    return !ok;
}
