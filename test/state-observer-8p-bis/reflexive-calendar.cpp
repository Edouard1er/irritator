// Standalone calendar of each 8J child, usable with the 8J and current libraries.
#include <irritator/core.hpp>

#include <cmath>
#include <iomanip>
#include <iostream>

int main()
{
    for (const double factor : { .5, 2. }) {
        irt::simulation sim;
        auto& stock = sim.alloc<irt::qss3_integrator>();
        auto& source = sim.alloc<irt::constant>();
        auto& criterion = sim.alloc<irt::qss3_power>();
        sim.parameters[sim.get_id(stock)].set_integrator(7., .00001);
        sim.parameters[sim.get_id(source)].set_constant(factor, 0.);
        sim.parameters[sim.get_id(criterion)].reals[0] = 2000.;
        auto& stock_model = irt::get_model(stock);
        auto& source_model = irt::get_model(source);
        auto& criterion_model = irt::get_model(criterion);
        if (sim.connect(source_model, 0, stock_model, 0).has_error() ||
            sim.connect(source_model, 0, criterion_model, 0).has_error()) return 1;
        sim.limits.set_bound(0., 2.);
        if (sim.initialize().has_error()) return 1;
        std::cout << std::setprecision(17) << "factor " << factor << '\n';
        unsigned calls = 0;
        while (!sim.current_time_expired()) {
            if (++calls >= 16 || sim.run().has_error()) return 1;
            std::cout << calls << ' ' << sim.current_time() << " next "
                      << source_model.tn << ' ' << stock_model.tn << ' '
                      << criterion_model.tn << '\n';
        }
        const auto value = criterion.observation(0., 0.).value;
        std::cout << "valid " << std::isfinite(value) << '\n';
        if (sim.finalize().has_error()) return 1;
    }
}
