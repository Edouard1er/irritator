// Distributed under the Boost Software License, Version 1.0.
#include <rapidjson/document.h>

#include <filesystem>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <string>

int run_guiers_probe(const rapidjson::Value& request, const rapidjson::Value& options);

namespace {
rapidjson::Document read_json(std::istream& input, std::size_t limit)
{
    std::string contents;
    char bytes[4096];
    while (input.read(bytes, sizeof bytes) || input.gcount()) {
        contents.append(bytes, static_cast<std::size_t>(input.gcount()));
        if (contents.size() > limit)
            throw std::invalid_argument("Probe input exceeds its byte limit");
    }
    rapidjson::Document result;
    result.Parse<rapidjson::kParseFullPrecisionFlag | rapidjson::kParseValidateEncodingFlag |
                 rapidjson::kParseIterativeFlag>(contents.data(), contents.size());
    if (result.HasParseError() || !result.IsObject())
        throw std::invalid_argument("Invalid probe JSON");
    return result;
}
}

int main(int argc, char** argv)
{
    try {
        if (argc != 2)
            throw std::invalid_argument("Usage: guiers-probe <options.json> < request.json");
        std::ifstream file(std::filesystem::path(argv[1]), std::ios::binary);
        if (!file)
            throw std::invalid_argument("Could not open the probe options");
        const auto options = read_json(file, 16 * 1024);
        return run_guiers_probe(read_json(std::cin, 192 * 1024), options);
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 2;
    }
}
