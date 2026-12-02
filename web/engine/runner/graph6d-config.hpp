// Distributed under the Boost Software License, Version 1.0.
#pragma once

#include <rapidjson/fwd.h>
#include <rapidjson/stringbuffer.h>
#include <rapidjson/writer.h>

#include <array>
#include <iterator>
#include <stdexcept>
#include <string_view>
#include <utility>

namespace graph6d {
struct run_error : std::runtime_error {
    const char* code;
    int category;
    int native_code;

    run_error(const char* code, const std::string& message, int category = -1, int native_code = -1)
      : std::runtime_error(message), code(code), category(category), native_code(native_code)
    {}
};

inline constexpr std::string_view cells[] = {
    "C0", "C1", "C2", "C3", "C4", "C5", "C6", "C7"
};
inline constexpr std::string_view edges[] = {
    "E0_1", "E0_2", "E0_3", "E1_3", "E1_4", "E2_3", "E2_5",
    "E3_4", "E3_5", "E3_6", "E4_7", "E5_6", "E6_7"
};

struct population_parameters {
    double biomass;
    double area;
    double growth;
    double kappa;
    bool operator==(const population_parameters&) const = default;
};

struct graph_configuration {
    int end_day;
    int samples_per_day;
    double quantum;
    std::array<population_parameters, std::size(cells)> populations;
    std::array<double, std::size(edges)> conductances;
    bool operator==(const graph_configuration&) const = default;
};

struct hydrated_parameters {
    graph_configuration configuration;
    std::array<double, std::size(cells)> density_gains;
};

using json_writer = rapidjson::Writer<rapidjson::StringBuffer>;

std::pair<std::string_view, graph_configuration> read_request(const rapidjson::Value& request);
void write_configuration(json_writer& writer, std::string_view scenario, const hydrated_parameters& effective);
} // namespace graph6d
