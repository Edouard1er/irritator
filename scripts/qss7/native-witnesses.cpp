#include <irritator/core.hpp>

#include <array>
#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <string_view>

namespace {
using Qss = irt::qss3_integrator;
constexpr auto inf = std::numeric_limits<double>::infinity();

void require(bool condition, const char* message)
{
    if (!condition)
        throw std::runtime_error(message);
}

void check(irt::status status)
{
    if (status.has_error()) {
        std::cerr << "native error " << status.error().value() << '\n';
        throw std::runtime_error("Unexpected native diagnostic");
    }
}

void print(const auto& values)
{
    for (const auto value : values)
        std::cout << ' ' << value;
    std::cout << '\n';
}

std::array<double, 11> state(const Qss& q)
{
    return {q.X, q.q, q.u, q.mu, q.pu, q.mq, q.pq, q.dQ, q.sigma,
            q.physical_origin, q.physical_deadline};
}

struct witness {
    const char* label;
    double date, old_deadline, initial, quantum, initial_slope;
    irt::message message;
};

constexpr witness c0132{"C0132", 0x1.13f0e8d344720p-9, 0x1.13f0e8d344724p-9,
    0x1.40f2d3caf2a35p-4, 0x1.06ebc9c356210p-16, 0x1.e7d77f5d70cf4p-8,
    {0x1.e8486edf61961p-8, 0x1.a32bb42473b91p-9, 0x1.18a45c86b65a2p-13}};
constexpr witness c0234{"C0234", 0.000624999999999999, 0.0006249999999999998,
    3.7856032544892586, std::bit_cast<double>(0x3f28cf3037a55095ULL), 0.3028482603591408,
    {0.30288487202877257, 0.058582290392002724, 0.002895284387063246}};
constexpr witness v2{"v2", 0., inf, 0., 0x1p-100, 0., {0x1p-600, 0.875, 3.}};

void replay(const witness& input, std::string_view policy, bool power)
{
    irt::simulation sim;
    auto& q = sim.alloc<Qss>();
    auto& source = sim.alloc<irt::qss3_gain>();
    auto& counter = sim.alloc<irt::counter>();
    auto& model = irt::get_model(q);
    auto& source_model = irt::get_model(source);
    sim.parameters[sim.get_id(q)].set_integrator(input.initial, input.quantum);
    sim.parameters[sim.get_id(source)].set_gain(1.);
    check(sim.connect(source_model, 0, model, 0));
    check(sim.connect(model, 0, irt::get_model(counter), 0));
    sim.limits.set_bound(0., power ? 0x1p500 : 1.);
    check(sim.initialize());
    check(sim.run());

    q.X = q.q = input.initial;
    q.u = input.initial_slope;
    q.mu = q.pu = q.mq = q.pq = 0.;
    q.sigma = q.physical_deadline = input.old_deadline;
    q.physical_origin = 0.;
    model.absolute_tn = model.tn = input.old_deadline;
    if (std::isfinite(input.old_deadline))
        sim.sched.reintegrate(model, input.old_deadline);
    source.value = {input.message[0], input.message[1], input.message[2]};
    source.sigma = 0.;
    source_model.tn = input.date;
    sim.sched.reintegrate(source_model, input.date);

    const auto first = sim.run();
    std::cout << input.label << " external " << (first.has_error() ? first.error().value() : 0);
    print(state(q));
    require(sim.current_time() == input.date && q.u == input.message[0] && q.pu == input.message[2],
            "Unexpected transition inputs");
    if (policy == "p0") {
        require(power || q.sigma == inf, "Expected historical deadline loss");
        return;
    }
    check(first);
    const auto duration = q.sigma;
    const auto deadline = q.physical_deadline;
    require(duration > 0. && std::isfinite(duration) && deadline > input.date && model.tn == deadline,
            "Deadline was not restored");
    const auto observation = q.observation(deadline, duration);
    std::cout << input.label << " observation";
    print(std::array{observation.value, observation.slope, observation.curvature});
    check(sim.run());
    require(sim.current_time() == deadline && sim.active_output_ports.size() == 1 &&
            sim.active_output_ports[0] == q.y[0], "Missing native lambda emission");
    const auto message = sim.active_output_messages.front();
    std::cout << input.label << " lambda";
    print(std::array{message[0], message[1], message[2]});
    std::cout << input.label << " internal";
    print(state(q));
    if (power && policy != "e3") {
        require(input.quantum < 1. ? q.X == 0. : !std::isfinite(q.X),
                "Expected historical internal evaluation limitation");
    } else {
        require(std::isfinite(q.X) && q.X == q.q && q.physical_deadline > deadline,
                "Quantification did not advance");
        if (power) {
            constexpr auto tolerance = 32 * std::numeric_limits<double>::epsilon();
            require(std::abs(q.X / input.quantum - 1.) <= tolerance &&
                    std::abs(q.sigma / input.quantum - 1.) <= tolerance &&
                    message[0] == q.X && message[1] == q.u && message[2] == q.pq,
                    "Bad range-safe evaluation or next duration");
        }
    }
}
} // namespace

int main(int argc, char** argv)
{
    if (argc != 2)
        return 2;
    const std::string_view policy = argv[1];
    try {
        std::cout << std::hexfloat;
        for (const auto item : {c0132, c0234, v2})
            replay(item, policy, false);
        for (const auto k : {-400, 400})
            replay({k < 0 ? "k=-400" : "k=400", 0., inf, 0., std::ldexp(1., k), 0.,
                    {0., 0., std::ldexp(3., -2 * k)}}, policy, true);

        Qss q;
        for (const double t : {0x1p-9, 0x1p53}) {
            for (const double s : {0., 0x1p-63, 1.}) {
                q.sigma = s;
                q.physical_schedule(t);
                std::cout << "historical schedule";
                print(std::array{t, s, t + s, q.physical_deadline, std::nextafter(t, inf)});
                if (s == 0. || t == 0x1p53)
                    require(q.physical_deadline == t, "Historical calendar changed");
            }
        }
#ifdef QSS7_V4
        for (const double t : {0x1p-9, 0x1p53}) {
            q.X = q.q = q.u = q.mu = q.pu = q.mq = q.pq = 0.;
            q.dQ = 0x1p-400;
            q.sigma = inf;
            const auto result = q.external(0., irt::message{0., 0., 0x1.8p801}, t);
            require(result.has_error() && result.error().value() ==
                    irt::ordinal(irt::simulation_errc::qss3_crossing_date_error),
                    "Missing diagnostic for absorbed restoration");
            std::cout << "restoration date diagnostic";
            print(std::array{t, 0x1p-400});
        }
#endif
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
