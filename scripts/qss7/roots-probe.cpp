#include <irritator/core.hpp>

#include <iostream>

#ifndef REFERENCE
using crossing = irt::qss3_integrator::monotone_crossing;
#endif

int main()
{
    const auto read = [](double& value) {
        std::uint64_t bits{};
        if (!(std::cin >> std::hex >> bits))
            return false;
        value = std::bit_cast<double>(bits);
        return true;
    };
    const auto print = [](double value) {
        std::cout << std::hex << std::bit_cast<std::uint64_t>(value);
    };
    char mode{};
    while (std::cin >> mode) {
        double p, a, b, gap, last, error;
        if (!(read(p) && read(a) && read(b) && read(gap) && read(last) && read(error)))
            return 2;
        if (mode == 's') {
#ifndef REFERENCE
#ifdef QSS7_V4
            if (last > 0. && std::isfinite(last)) {
                std::cout << "0 ";
                print(last);
                std::cout << '\n';
                continue;
            }
#endif
            const auto result = crossing::solve(p, a, b, gap, last);
            std::cout << static_cast<int>(result.status) << ' ';
            print(result.duration);
#else
            return 3;
#endif
        } else {
            irt::qss3_integrator integrator;
            integrator.X = error;
            integrator.q = integrator.u = integrator.mu = integrator.pu = 0.;
            integrator.mq = integrator.pq = 0.;
            integrator.dQ = gap;
            integrator.sigma = last;
            const auto status = integrator.external(0., irt::message{b, a * 2., p});
            std::cout << (status.has_error() ? 1 : 0) << ' ';
            print(integrator.sigma);
        }
        std::cout << '\n';
    }
}
