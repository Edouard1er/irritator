#include "dated-qss-observation.hpp"

#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <string_view>

namespace {
using Qss = irt::qss3_integrator;
constexpr double inf = std::numeric_limits<double>::infinity();
constexpr double quantum = 0x1.bp-402;
constexpr double cubic = 0x1.8p801;
constexpr double origin = 0x1p-348;

void require(bool condition, const char* message)
{
    if (!condition)
        throw std::runtime_error(message);
}

int code(const irt::status& result)
{
    return result.has_error() ? result.error().value() : 0;
}

void check(const irt::status& result)
{
    if (result.has_error())
        throw std::runtime_error("Native status " + std::to_string(code(result)));
}

void print(const char* name, const auto& values)
{
    std::cout << name;
    for (const double value : values)
        std::cout << ' ' << value;
    std::cout << '\n';
}

struct fixture {
    irt::simulation sim;
    Qss& q = sim.alloc<Qss>();
    irt::qss3_gain& source = sim.alloc<irt::qss3_gain>();
    irt::counter& sink = sim.alloc<irt::counter>();
    graph_native::dated_qss_observation reader{sim, 1.};

    explicit fixture(double dQ)
    {
        sim.parameters[sim.get_id(q)].set_integrator(0., dQ);
        sim.parameters[sim.get_id(source)].set_gain(1.);
        check(sim.connect(irt::get_model(source), 0, irt::get_model(q), 0));
        check(sim.connect(irt::get_model(q), 0, irt::get_model(sink), 0));
        reader.attach(std::array{sim.get_id(q)});
        sim.limits.set_bound(0., 1.);
        check(sim.initialize());
        reader.bind();
        while (sim.next_time() == 0.)
            check(sim.run());
        require(q.sigma == inf, "Startup microstep failed to passivate");
    }

    void send(double t, irt::message message)
    {
        source.value = {message[0], message[1], message[2]};
        source.sigma = 0.;
        auto& model = irt::get_model(source);
        model.tn = t;
        sim.sched.reintegrate(model, t);
    }

    void print_state(const char* name) const
    {
        print(name, std::array{q.X, q.q, q.u, q.mu, q.pu, q.mq, q.pq, q.sigma,
                               q.physical_origin, q.physical_deadline,
                               irt::get_model(q).tn, sim.next_time()});
    }

    void print_left()
    {
        const auto left = q.observation(q.physical_deadline, 0.);
        print("left", std::array{left.value, left.slope, left.curvature});
    }

    void print_lambda()
    {
        for (std::size_t i = 0; i < sim.active_output_ports.size(); ++i)
            if (sim.active_output_ports[i] == q.y[0]) {
                print("lambda", sim.active_output_messages[i]);
                return;
            }
        throw std::runtime_error("Missing physical lambda");
    }

    void read()
    {
        const auto date = sim.current_time();
        const auto deadline = q.physical_deadline;
        reader.read(date, 20);
        print("closed-read", std::array{date, reader.value(0)});
        require(reader.value(0) == q.X && q.physical_deadline == deadline,
                "Closed-date read changed the physical state or deadline");
    }
};

void distorted(bool same_date_bag)
{
    fixture f(quantum);
    std::cout << (same_date_bag ? "distorted-same-date\n" : "distorted-internal\n");
    f.send(origin, {0., 0., cubic});
    const auto restoration = f.sim.run();
    std::cout << "external-status " << code(restoration) << '\n';
#ifdef QSS7_T1
    require(code(restoration) == irt::ordinal(irt::simulation_errc::qss3_calendar_distortion_error),
            "Distorted calendar accepted by T1");
    require(f.q.physical_deadline == inf, "Diagnostic published a physical deadline");
#else
    check(restoration);
    f.print_state("scheduled");
    const auto deadline = f.q.physical_deadline;
    require(f.sim.next_time() == deadline && deadline - origin == 0x1p-400,
            "Counterexample did not reach the scheduler");
    f.print_left();
    if (same_date_bag)
        f.send(deadline, {8., 9., 0.});
    check(f.sim.run());
    f.print_lambda();
    f.print_state("consumed");
    require(std::abs(f.q.X / quantum - 1.) <= 32 * std::numeric_limits<double>::epsilon() &&
            f.q.X == f.q.q && f.q.physical_origin == deadline, "Wrong internal advance");
    if (same_date_bag)
        require(f.q.u == 8. && f.q.mu == 9. && f.q.pu == 0., "External bag was not applied");
    if (!same_date_bag)
        f.read();
#endif
}

void boundary(bool same_date_bag)
{
    fixture f(0x1p-401);
    const auto earlier = std::nextafter(origin, 0.);
    f.send(earlier, {0., 0., 0x1.8p803});
    check(f.sim.run());
    std::cout << (same_date_bag ? "boundary-confluence\n" : "boundary-robust-next\n");
    f.print_state("scheduled");
    require(f.sim.next_time() == origin, "Wrong boundary deadline");
    f.print_left();
    if (same_date_bag)
        f.send(origin, {3., 0., 0.});
    const auto next = f.sim.run();
    std::cout << "next-status " << code(next) << '\n';
    f.print_lambda();
    f.print_state("consumed");
    if (!same_date_bag) {
        require(code(next) == irt::ordinal(irt::simulation_errc::qss3_crossing_date_error),
                "Missing absorbed-next diagnostic");
    } else {
#ifdef QSS7_T1
        check(next);
        require(f.q.X == f.q.q && f.q.u == 3. && f.q.pu == 0. &&
                f.q.physical_origin == origin && f.q.physical_deadline > origin,
                "Confluent bag did not select the published deadline");
        f.read();
#else
        require(code(next) == irt::ordinal(irt::simulation_errc::qss3_crossing_date_error),
                "T0 did not validate the provisional deadline");
#endif
    }
}

void distorted_next()
{
    fixture f(quantum);
    f.send(std::nextafter(origin, 0.), {19. / 32., 0., cubic});
    check(f.sim.run());
    require(f.sim.next_time() == origin, "Wrong first deadline before distorted follow-up");
    std::cout << "distorted-robust-next\n";
    f.print_state("scheduled");
    const auto next = f.sim.run();
    std::cout << "next-status " << code(next) << '\n';
    f.print_lambda();
    f.print_state("consumed");
#ifdef QSS7_T1
    require(code(next) == irt::ordinal(irt::simulation_errc::qss3_calendar_distortion_error),
            "Missing diagnosis for positive but distorted next date");
#else
    check(next);
    require(f.q.sigma == 0x1.8p-401 && f.q.physical_deadline - origin == 0x1p-400,
            "T0 did not publish the distorted next date");
#endif
}

#ifdef QSS7_T1
void matrix()
{
    std::uint64_t origin_bits, duration_bits, p_bits, a_bits, b_bits, gap_bits, quantum_bits;
    while (std::cin >> std::hex >> origin_bits >> duration_bits >> p_bits >> a_bits >> b_bits >> gap_bits >> quantum_bits) {
        const auto t = std::bit_cast<double>(origin_bits);
        const auto s = std::bit_cast<double>(duration_bits);
        const auto p = std::bit_cast<double>(p_bits);
        const auto a = std::bit_cast<double>(a_bits);
        const auto b = std::bit_cast<double>(b_bits);
        const auto g = std::bit_cast<double>(gap_bits);
        const auto dQ = std::bit_cast<double>(quantum_bits);
        Qss q;
        q.sigma = s;
        q.physical_schedule(t);
        const auto date = t + s;
        const auto result = Qss::check_temporal_deadline(t, s, dQ - g, b, 2*a, p,
                                                        0., 0., 0., g, dQ, a, b);
        std::cout << std::dec << code(result) << std::hex << ' '
                  << std::bit_cast<std::uint64_t>(date) << ' '
                  << std::bit_cast<std::uint64_t>(date - t) << ' '
                  << std::bit_cast<std::uint64_t>(q.physical_deadline) << '\n';
    }
}
#endif
} // namespace

int main(int argc, char** argv)
{
    try {
        std::cout << std::hexfloat;
#ifdef QSS7_T1
        if (argc == 2 && std::string_view(argv[1]) == "matrix") {
            matrix();
            return 0;
        }
        std::cout << "codes " << irt::ordinal(irt::simulation_errc::qss3_crossing_date_error)
                  << ' ' << irt::ordinal(irt::simulation_errc::qss3_calendar_distortion_error)
                  << ' ' << irt::ordinal(irt::simulation_errc::qss3_evaluation_range_error) << '\n';
#endif
        distorted(false);
        distorted(true);
        boundary(false);
        boundary(true);
        distorted_next();
    } catch (const std::exception& e) {
        std::cerr << e.what() << '\n';
        return 1;
    }
}
