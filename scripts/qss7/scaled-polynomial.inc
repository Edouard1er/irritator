    // The fast path bounds every nonzero product, including powers formed
    // before multiplying by the coefficient, within the normal range.
    static bool ordinary_coefficient(real c) noexcept
    {
        const auto magnitude = std::abs(c);
        return c == zero || (magnitude >= 0x1p-256 && magnitude <= 0x1p256);
    }

    static bool ordinary_polynomial(time s, real b, real a, real p) noexcept
    {
        const auto magnitude = std::abs(s);
        return (s == zero || (magnitude >= 0x1p-128 && magnitude <= 0x1p128)) &&
               ordinary_coefficient(b) && ordinary_coefficient(a) &&
               ordinary_coefficient(p);
    }

    // These terms remain unrounded with respect to the binary64 exponent
    // range until the final conversion. Mantissa arithmetic is binary64.
    struct scaled_term {
        real mantissa;
        int exponent;

        static scaled_term normalized(real m, int e) noexcept
        {
            int shift{};
            const auto fraction = std::frexp(m, &shift);
            return { fraction, e + shift };
        }

        static scaled_term product(real c, time s, int degree,
                                   real factor = one) noexcept
        {
            if (c == zero || (degree != 0 && s == zero))
                return { zero, 0 };
            int ec{}, es{};
            auto m = std::frexp(c, &ec);
            const auto fraction = std::frexp(s, &es);
            for (int i = 0; i < degree; ++i)
                m *= fraction;
            return normalized(factor == three ? m / three : m * factor,
                              ec + degree * es);
        }

        static real total(std::initializer_list<scaled_term> terms) noexcept
        {
            std::array<scaled_term, 4> ordered{};
            auto last = ordered.begin();
            for (const auto term : terms)
                if (term.mantissa != zero)
                    *last++ = term;
            std::sort(ordered.begin(), last, [](auto lhs, auto rhs) {
                if (lhs.exponent != rhs.exponent)
                    return lhs.exponent > rhs.exponent;
                return std::abs(lhs.mantissa) > std::abs(rhs.mantissa);
            });
            scaled_term sum{ zero, 0 };
            for (auto it = ordered.begin(); it != last; ++it) {
                if (sum.mantissa == zero) {
                    sum = *it;
                } else {
                    const int shared = std::max(sum.exponent, it->exponent);
                    sum = normalized(std::ldexp(sum.mantissa, sum.exponent - shared) +
                                     std::ldexp(it->mantissa, it->exponent - shared), shared);
                }
            }
            return std::ldexp(sum.mantissa, sum.exponent);
        }
    };

    static real scaled_value(real x, real b, real a, real p, time s) noexcept
    {
        using term = scaled_term;
        return term::total({ term::product(x, s, 0), term::product(b, s, 1),
                             term::product(a, s, 2, 0.5),
                             term::product(p, s, 3, three) });
    }

    static real scaled_slope(real b, real a, real p, time s) noexcept
    {
        using term = scaled_term;
        return term::total({ term::product(b, s, 0), term::product(a, s, 1),
                             term::product(p, s, 2) });
    }

    static real scaled_curvature(real a, real p, time s, bool half) noexcept
    {
        using term = scaled_term;
        return term::total({ term::product(a, s, 0, half ? 0.5 : one),
                             term::product(p, s, 1, half ? one : two) });
    }

    static time scaled_cubic_duration(real quantum, real p) noexcept
    {
        int eq{}, ep{};
        const auto mq = std::frexp(quantum, &eq);
        const auto mp = std::frexp(std::abs(p), &ep);
        const int power = eq - ep;
        return std::ldexp(std::cbrt(std::ldexp(three * mq / mp, power % 3)), power / 3);
    }
