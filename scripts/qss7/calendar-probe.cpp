#include <irritator/core.hpp>

#include <iomanip>
#include <iostream>

int main()
{
    irt::qss3_integrator q;
    constexpr double t = 0x1p-348;
    constexpr double expected = 0x1.8p-401;
    q.X = q.q = q.u = q.mu = q.pu = q.mq = q.pq = 0.;
    q.dQ = 0x1.bp-402;
    q.sigma = std::numeric_limits<double>::infinity();
    const auto external = q.external(0., irt::message{0., 0., 0x1.8p801}, t);
    if (external.has_error())
        return 1;
    q.physical_schedule(t);
    const auto sigma = q.sigma;
    const auto elapsed = q.physical_deadline - t;
    const auto observed = q.observation(q.physical_deadline, elapsed).value;
    const auto next = q.internal(q.physical_deadline);
    std::cout << std::hexfloat << "origin " << t << " exact duration " << expected
              << " restored duration " << sigma << " effective elapsed " << elapsed << '\n'
              << "quantum " << q.dQ << " left observation " << observed << " advanced state " << q.X
              << " next sigma " << q.sigma << '\n';
    return next.has_error() || elapsed != 0x1p-400 || observed != 0x1p-400 ||
           std::abs(q.X / q.dQ - 1.) > 32 * std::numeric_limits<double>::epsilon() ||
           !(observed > 2 * q.X);
}
