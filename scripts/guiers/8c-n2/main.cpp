#include "state.hpp"
#include <rapidjson/document.h>

#include <iostream>
#include <iomanip>
#include <iterator>
#include <stdexcept>
#include <string>

int run_guiers_mobility(const rapidjson::Value&, bool fishing, bool coupled);
int run_n2_calendar()
{
    const double start = std::ldexp(1., 53);
    std::cout << std::setprecision(17) << '[';
    bool first = true;
    bool passed = true;
    for (const double requested : {0.5, 1.5, 2.1}) {
        irt::n2_state state;
        state.initial = {1., 0.};
        state.area = {1., 1.};
        const auto rate = state.courant / requested;
        state.edges = {{0, 1, rate, rate}};
        state.end = start + 16.;
        state.prepare();
        irt::simulation sim;
        sim.limits.set_bound(start, std::nextafter(state.end, INFINITY));
        auto& atom = sim.alloc<irt::n2_conservative>();
        atom.x.resize(2);
        atom.state = &state;
        auto status = sim.initialize();
        unsigned calls = 0;
        while (!status.has_error() && sim.next_time() <= state.end && calls < 30) {
            ++calls;
            status = sim.run();
        }
        const std::string_view code = state.failure ? state.failure : status.has_error() ? "ENGINE_ERROR" : "finished";
        if (requested == 0.5) passed &= code == "ABSORBED_DURATION" && state.steps == 0 && calls == 1;
        if (requested == 1.5) passed &= code == "NO_ADMISSIBLE_DATE" && state.steps == 0 && calls == 1;
        if (requested == 2.1) passed &= code == "finished" && state.steps == 8 && state.date == state.end && state.min_step == 2.;
        if (!first) std::cout << ',';
        first = false;
        std::cout << "{\"origin\":" << start << ",\"requested\":" << requested << ",\"status\":\"" << code
                  << "\",\"calls\":" << calls << ",\"steps\":" << state.steps
                  << ",\"elapsed\":" << state.date - start << ",\"maxCourant\":" << state.max_courant << '}';
    }
    std::cout << "]\n";
    return passed ? 0 : 2;
}

int main(int argc, char** argv)
{
    try {
        if (argc == 2 && std::string_view(argv[1]) == "--calendar") return run_n2_calendar();
        if (argc != 1) throw std::invalid_argument("Usage: guiers-8c-n2 [--calendar]");
        const std::string input((std::istreambuf_iterator<char>(std::cin)), {});
        if (input.size() > 512 * 1024) throw std::invalid_argument("Request exceeds 512 KiB");
        rapidjson::Document request;
        request.Parse<rapidjson::kParseFullPrecisionFlag | rapidjson::kParseValidateEncodingFlag |
                      rapidjson::kParseIterativeFlag>(input.data(), input.size());
        if (request.HasParseError() || !request.IsObject()) throw std::invalid_argument("Invalid request");
        return run_guiers_mobility(request, true, true);
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 2;
    }
}
