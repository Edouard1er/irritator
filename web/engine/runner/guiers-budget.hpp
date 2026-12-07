#pragma once

#include <charconv>
#include <cstdlib>
#include <stdexcept>
#include <string>
#include <string_view>

namespace guiers_budget {
inline unsigned read(const char* name, unsigned fallback, unsigned maximum)
{
    const auto* raw = std::getenv(name);
    if (!raw) return fallback;
    const std::string_view value(raw);
    unsigned result = 0;
    const auto [end, error] = std::from_chars(value.data(), value.data() + value.size(), result);
    if (error != std::errc{} || end != value.data() + value.size() || result == 0 || result > maximum)
        throw std::invalid_argument(std::string("Invalid runner budget: ") + name);
    return result;
}

inline std::string exceeded(const char* resource, std::size_t requested, std::size_t available, const char* setting)
{
    return std::string("Runner operational budget for ") + resource + ": " + std::to_string(requested) +
        " requested, " + std::to_string(available) + " available (" + setting + ")";
}
}
