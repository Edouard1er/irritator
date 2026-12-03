    // These budgets qualify the corrected deadlines only. The root solver and
    // the scheduler's historical treatment of other advances stay in place.
    static constexpr real temporal_epsilon = std::numeric_limits<real>::epsilon();
    static constexpr real temporal_quantum_budget = 0x1p-10;

    static bool temporal_within(std::initializer_list<scaled_term> terms,
                                scaled_term limit) noexcept
    {
        int scale = limit.exponent;
        for (const auto term : terms)
            if (term.mantissa != zero)
                scale = std::max(scale, term.exponent);
        const auto align = [scale](scaled_term term) {
            return term.mantissa == zero ? zero :
                   std::ldexp(term.mantissa, term.exponent - scale);
        };
        real sum = zero;
        for (const auto term : terms)
            sum += align(term);
        return std::abs(sum) <= align(limit);
    }

    static bool temporal_close(real lhs, real rhs, real reference,
                               bool derivative = false) noexcept
    {
        if (lhs == rhs)
            return true;
        using term = scaled_term;
        const auto difference = { term::product(lhs, zero, 0),
                                  term::product(-rhs, zero, 0) };
        const auto limit = term::product(reference, zero, 0, temporal_quantum_budget);
        return temporal_within(difference, limit) ||
               (derivative && std::abs(lhs - rhs) <= std::numeric_limits<real>::denorm_min());
    }

    static status check_temporal_deadline(time origin, time duration,
                                          real x0, real slope, real curvature, real cubic,
                                          real q0, real q_slope, real q_half_curvature,
                                          real gap, real quantum, real a, real b) noexcept
    {
        const auto deadline = origin + duration;
        if (!std::isfinite(deadline) || !(deadline > origin) ||
            !std::isfinite(duration) || !(duration > zero))
            return make_error(simulation_errc::qss3_crossing_date_error);
        const auto elapsed = deadline - origin;
        if (!std::isfinite(elapsed) || !(elapsed > zero))
            return make_error(simulation_errc::qss3_crossing_date_error);

        using term = scaled_term;
        const auto residual = [&](time s) {
            return std::array{ term::product(std::abs(cubic), s, 3, three),
                               term::product(a, s, 2), term::product(b, s, 1),
                               term::product(-gap, zero, 0) };
        };
        const auto within_residual = [](const auto& terms, real reference, real budget) {
            return temporal_within({ terms[0], terms[1], terms[2], terms[3] },
                                   term::product(reference, zero, 0, budget));
        };
        const auto relative = residual(duration);
        const auto dated = residual(elapsed);
        constexpr auto margin = 8 * temporal_epsilon;
        if (!within_residual(relative, gap, 32 * temporal_epsilon - margin) ||
            !within_residual(dated, gap, 0x1p-4 - margin) ||
            !within_residual(dated, quantum, temporal_quantum_budget - 2 * margin))
            return make_error(simulation_errc::qss3_calendar_distortion_error);

        const auto quantized = [&](time s) {
            if (ordinary_polynomial(s, q_slope, q_half_curvature, zero))
                return std::array{ q0 + (q_slope * s + q_half_curvature * (s * s)),
                                   q_slope + two * q_half_curvature * s };
            return std::array{ term::total({ term::product(q0, s, 0),
                                            term::product(q_slope, s, 1),
                                            term::product(q_half_curvature, s, 2) }),
                               scaled_curvature(q_slope, q_half_curvature, s, false) };
        };
        const auto qs = quantized(duration);
        const auto qh = quantized(elapsed);
        const auto observed = ordinary_polynomial(elapsed, slope, curvature, cubic)
                                ? qss_observation(x0, slope, curvature, cubic, deadline, elapsed)
                                : raw_sample{ deadline,
                                              scaled_value(x0, slope, curvature, cubic, elapsed),
                                              scaled_slope(slope, curvature, cubic, elapsed),
                                              scaled_curvature(curvature, cubic, elapsed, false) };

        real emitted, consumed, emitted_slope, consumed_slope, emitted_half, consumed_curvature;
        if (ordinary_polynomial(duration, slope, curvature, cubic)) {
            const auto square = duration * duration;
            const auto cube = square * duration;
            const auto linear = slope * duration;
            const auto quadratic = (curvature * square) / two;
            const auto cubic_term = (cubic * cube) / three;
            emitted = ((x0 + linear) + quadratic) + cubic_term;
            consumed = x0 + ((linear + quadratic) + cubic_term);
            emitted_slope = (slope + curvature * duration) + cubic * square;
            consumed_slope = slope + (curvature * duration + cubic * square);
            emitted_half = curvature / two + cubic * duration;
            consumed_curvature = curvature + two * cubic * duration;
        } else {
            emitted = consumed = scaled_value(x0, slope, curvature, cubic, duration);
            emitted_slope = consumed_slope = scaled_slope(slope, curvature, cubic, duration);
            emitted_half = scaled_curvature(curvature, cubic, duration, true);
            consumed_curvature = scaled_curvature(curvature, cubic, duration, false);
        }
        const auto consumed_half = consumed_curvature / two;
        const auto observed_half = observed.curvature / two;
        for (const auto value : { qs[0], qs[1], qh[0], qh[1], emitted, consumed,
                                  emitted_slope, consumed_slope, emitted_half, consumed_curvature,
                                  observed.value, observed.slope, observed.curvature })
            if (!std::isfinite(value))
                return make_error(simulation_errc::qss3_evaluation_range_error);
        const auto derivatives_close = [](real lhs, real rhs) {
            return temporal_close(lhs, rhs, std::max(std::abs(lhs), std::abs(rhs)), true);
        };
        if (!temporal_close(emitted, consumed, quantum) ||
            !temporal_close(emitted, observed.value, quantum) ||
            !temporal_close(consumed, observed.value, quantum) ||
            !temporal_close(qs[0], qh[0], quantum) ||
            !derivatives_close(qs[1], qh[1]) ||
            !derivatives_close(emitted_slope, consumed_slope) ||
            !derivatives_close(emitted_slope, observed.slope) ||
            !derivatives_close(consumed_slope, observed.slope) ||
            !derivatives_close(emitted_half, consumed_half) ||
            !derivatives_close(emitted_half, observed_half) ||
            !derivatives_close(consumed_curvature, observed.curvature))
            return make_error(simulation_errc::qss3_calendar_distortion_error);
        return success();
    }
