#include <irritator/core.hpp>

#include <iostream>

int main()
{
    using Qss = irt::qss3_integrator;
    const auto read = [](double& x) {
        std::uint64_t bits{};
        if (!(std::cin >> std::hex >> bits))
            return false;
        x = std::bit_cast<double>(bits);
        return true;
    };
    const auto print = [](const auto& values) {
        for (const auto v : values)
            std::cout << ' ' << std::hex << std::bit_cast<std::uint64_t>(v);
    };
    double s{};
    while (read(s)) {
        Qss q;
        if (!(read(q.X) && read(q.u) && read(q.mu) && read(q.pu) &&
              read(q.q) && read(q.mq) && read(q.pq) && read(q.dQ)))
            return 2;
        q.sigma = s;
        q.physical_origin = 0.;
        const auto [x, u, mu, pu] = std::array{q.X, q.u, q.mu, q.pu};
        const auto s2 = s * s, s3 = s2 * s;
        using term = Qss::scaled_term;
        const auto diagnostic = [](const irt::status& s) { return s.has_error() ? s.error().value() : 0; };
        const auto observation = q.observation(s, s);
        auto external = q;
        const auto ex = external.external(s, irt::message{0., 0., 0.});
        const auto in = q.internal();
        std::cout << std::dec << diagnostic(ex) << ' ' << diagnostic(in);
        print(std::array{
            x + (u * s + mu * s2 / 2. + pu * s3 / 3.), u + (mu * s + pu * s2), mu + 2. * pu * s,
            x + s * (u + s * (mu / 2. + s * (pu / 3.))), u + s * (mu + s * pu), mu + s * (2. * pu),
            Qss::scaled_value(x, u, mu, pu, s), Qss::scaled_slope(u, mu, pu, s),
            Qss::scaled_curvature(mu, pu, s, false), Qss::scaled_curvature(mu, pu, s, true),
            observation.value, observation.slope, observation.curvature,
            external.X, external.q, external.mq,
            q.X, q.u, q.mu, q.pq, q.sigma,
            term::total({term::product(pu, s, 3, 3.)}), term::total({term::product(mu, s, 2, .5)}),
        });
        std::cout << '\n';
    }
}
