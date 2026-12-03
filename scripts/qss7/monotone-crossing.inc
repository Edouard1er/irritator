// QSS-7 experiment: solve pu*s^3 + 3*a*s^2 + 3*b*s = 3*gap.
// All four quantities are finite, with pu and gap strictly positive.
// The sign is decisive only outside the rounding envelope.
struct monotone_crossing
{
    enum class outcome { found, below_range, above_range, unresolved_boundary };
    time duration;
    outcome status;

    static monotone_crossing solve(real pu, real a, real b, real gap,
                                   time historical) noexcept
    {
        constexpr auto infinity = time_domain<time>::infinity;
        constexpr real smallest = std::numeric_limits<real>::denorm_min();
        constexpr real largest = std::numeric_limits<real>::max();
        constexpr real tolerance = 8 * std::numeric_limits<real>::epsilon();

        int ep, ea, eb, eg;
        const real mp = std::frexp(pu, &ep);
        const real ma = std::frexp(a, &ea);
        const real mb = std::frexp(b, &eb);
        const real mg = std::frexp(gap, &eg);
        const auto residual = [&](real s) {
            int es;
            const real ms = std::frexp(s, &es);
            const int p = ep + 3 * es;
            const int q = ea + 2 * es;
            const int l = eb + es;
            int scale = std::max(p, eg);
            if (ma != 0.) scale = std::max(scale, q);
            if (mb != 0.) scale = std::max(scale, l);
            const auto scaled = [scale](real mantissa, int exponent) {
                const int shift = exponent - scale;
                return mantissa == 0. || shift < -64 ? 0. :
                                                       std::ldexp(mantissa, shift);
            };
            const real square = ms * ms;
            const real cubic = scaled(mp * square * ms, p);
            const real quadratic = scaled(3. * ma * square, q);
            const real linear = scaled(3. * mb * ms, l);
            const real target = scaled(3. * mg, eg);
            const real sum = (cubic + quadratic) + linear;
            return (sum - target) / std::max(sum, target);
        };

        // An interior, accurate historical result avoids changing valid dates.
        // Relative error certification also keeps this shortcut away from the
        // two range boundaries, where range classification takes precedence.
        if (historical >= 2. * smallest && historical <= largest / 2. &&
            std::abs(residual(historical)) <= tolerance)
            return { historical, outcome::found };

        const auto at_smallest = residual(smallest);
        if (at_smallest > tolerance)
            return { infinity, outcome::below_range };
        if (at_smallest >= -tolerance)
            return { infinity, outcome::unresolved_boundary };
        const auto at_largest = residual(largest);
        if (at_largest < -tolerance)
            return { infinity, outcome::above_range };
        if (at_largest <= tolerance)
            return { infinity, outcome::unresolved_boundary };

        // Unsigned binary64 encodings are ordered on the positive real axis.
        // The first probes reduce the exponent range as well as the mantissa
        // range. Each decisive sign strictly reduces the integer interval.
        auto low = std::bit_cast<std::uint64_t>(smallest);
        auto high = std::bit_cast<std::uint64_t>(largest);
        while (high - low > 1) {
            const auto middle = low + (high - low) / 2;
            const auto s = std::bit_cast<real>(middle);
            const auto value = residual(s);
            if (std::abs(value) <= tolerance)
                return { s, outcome::found };
            if (value < 0.)
                low = middle;
            else
                high = middle;
        }
        return { std::bit_cast<real>(high), outcome::found };
    }
};
