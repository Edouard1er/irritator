#pragma once

class bounded_writer : public rapidjson::Writer<rapidjson::StringBuffer> {
    using base = rapidjson::Writer<rapidjson::StringBuffer>;
    std::size_t m_values = 0;

    void count()
    {
        if (++m_values > 1'000'000)
            throw graph_native::run_error("OUTPUT_LIMIT", "Experimental response exceeds one million values");
    }

public:
    using base::base;
    bool Double(double value) { count(); return base::Double(value); }
    bool Uint(unsigned value) { count(); return base::Uint(value); }
    bool Uint64(std::uint64_t value) { count(); return base::Uint64(value); }
};
