#include <irritator/core.hpp>
#include <rapidjson/document.h>

#include <cmath>
#include <iomanip>
#include <iostream>
#include <iterator>
#include <stdexcept>
#include <string>
#include <string_view>

int run_guiers_mobility(const rapidjson::Value&, bool fishing, bool coupled);

int main(int argc, char** argv)
{
    try {
        if (argc == 2 && std::string_view(argv[1]) == "--calendar") {
            std::cout << std::setprecision(17);
            for (const double date : {std::ldexp(1., -9), std::ldexp(1., 53)})
                for (const double duration : {0., std::ldexp(1., -63)}) {
                    irt::qss3_integrator model;
                    model.sigma = duration;
                    model.physical_schedule(date);
                    std::cout << "{\"date\":" << date << ",\"duration\":" << duration
                              << ",\"deadline\":" << model.physical_deadline
                              << ",\"consumed\":" << model.physical_deadline - date << "}\n";
                }
            return 0;
        }
        if (argc != 1)
            throw std::invalid_argument("Usage: guiers-8c-n-trace [--calendar]");
        const std::string input((std::istreambuf_iterator<char>(std::cin)), {});
        if (input.size() > 512 * 1024)
            throw std::invalid_argument("Trace request exceeds 512 KiB");
        rapidjson::Document request;
        request.Parse<rapidjson::kParseFullPrecisionFlag |
                      rapidjson::kParseValidateEncodingFlag |
                      rapidjson::kParseIterativeFlag>(input.data(), input.size());
        if (request.HasParseError() || !request.IsObject())
            throw std::invalid_argument("Invalid trace request");
        return run_guiers_mobility(request, true, true);
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 2;
    }
}
