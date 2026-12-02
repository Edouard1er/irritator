struct minimal_capture final : irt::observation_sink {
    std::array<irt::observer_id, 2> ids;
    std::array<std::vector<irt::raw_sample>, 2> raws;
    std::array<std::vector<irt::resampled_sample>, 2> points;

    irt::status consume(const irt::observation_batch& batch) noexcept override
    {
        const auto i = std::ranges::find(ids, batch.id) - ids.begin();
        if (i == std::ssize(ids))
            return irt::make_error(irt::simulation_errc::range_error);
        raws[i].insert(raws[i].end(), batch.raws.begin(), batch.raws.end());
        points[i].insert(points[i].end(), batch.points.begin(), batch.points.end());
        return irt::success();
    }

    void rewind(const irt::simulation&) noexcept override {}
};

struct analytic_case {
    double day;
    coefficients first;
    std::optional<coefficients> second;
    std::array<coefficients, 3> expected;
};

template<class D>
void miniature(const char* type, std::size_t kind)
{
    const std::array phases{
        analytic_case{0., {3., 0., 0.}, coefficients{2., 0., 0.},
                      {coefficients{6., 0., 0.}, {5., 0., 0.}, {0., 0., 0.}}},
        analytic_case{1., {3., 2., 0.}, coefficients{2., -1., 0.},
                      {coefficients{6., 1., -2.}, {5., 1., 0.}, {0., 7., 0.}}},
        analytic_case{2., {3., 4., 2.}, coefficients{2., -1., 3.},
                      {coefficients{6., 5., 9.}, {5., 3., 5.}, {0., 11., -5.}}},
        // The second input stays on its segment, with coefficients (2.25, 2, 3)
        // translated to t=2.5; only the first input sends a message at that date.
        analytic_case{2.5, {6., -3., 1.}, std::nullopt,
                      {coefficients{13.5, 5.25, 14.25}, {8.25, -1., 4.}, {5.25, -12., -7.}}},
    };
    constexpr double end = 2.75;
    constexpr double dt = .125;
    irt::simulation sim;
    sim.limits.set_bound(0., end);
    auto& a = sim.alloc<irt::qss3_priority_2>();
    auto& b = sim.alloc<irt::qss3_priority_2>();
    auto& arithmetic = sim.alloc<D>();
    auto& gain = sim.alloc<irt::qss3_gain>();
    auto& source = irt::get_model(arithmetic);
    auto& terminal = irt::get_model(gain);
    require_native(sim.connect(irt::get_model(a), 0, source, 0), "Connect first input");
    require_native(sim.connect(irt::get_model(b), 0, source, 1), "Connect second input");
    require_native(sim.connect(source, 0, terminal, 0), "Connect terminal gain");
    sim.parameters[sim.models.get_id(terminal)].reals[0] = 1.;
    if constexpr (std::is_same_v<D, irt::qss3_wsum_2>) {
        sim.parameters[sim.models.get_id(source)].reals[0] = 2.;
        sim.parameters[sim.models.get_id(source)].reals[1] = -3.;
    }
    require_native(sim.observe(source, dt), "Observe original");
    require_native(sim.observe(terminal, dt), "Observe gain");
    // The native watch exposes lambda() for the unconnected output during this test.
    require_native(sim.watch(sim.models.get_id(terminal)), "Capture terminal emissions");
    minimal_capture capture;
    capture.ids = {source.obs_id, terminal.obs_id};
    irt::simulation_player player(sim);
    player.set_observation_sink(&capture);
    require_native(player.keep_history(false), "Disable test history");
    require_native(player.start(), "Start test");
    const auto schedule = [&](auto& input, double day, const coefficients& message) {
        input.value = message;
        auto& model = irt::get_model(input);
        model.tn = day;
        sim.sched.reintegrate(model, day);
        std::cout << "input," << type << ',' << day << ',' << (&input == &a ? "a" : "b");
        write_coefficients(std::cout, message);
        std::cout << '\n';
    };
    const auto close = [&](double actual, double expected, const char* field) {
        check(std::abs(actual - expected) < 1e-12,
              std::string(type) + " " + field + " " + std::to_string(actual) + " versus " + std::to_string(expected));
    };
    const auto step = [&](const analytic_case& phase, std::array<int, 2>& emitted) {
        require_native(player.step_forward(), "Advance test");
        for (std::size_t i = 0; i < sim.active_output_ports.size(); ++i) {
            const auto port = sim.active_output_ports[i];
            const int channel = port == arithmetic.y[0] ? 0 : port == gain.y[0] ? 1 : -1;
            if (channel < 0)
                continue;
            ++emitted[channel];
            const auto& msg = sim.active_output_messages[i];
            for (int j = 0; j < 3; ++j)
                close(msg[j], phase.expected[kind][j], "emitted coefficient");
            std::cout << "message," << type << ',' << phase.day << ',' << (channel == 0 ? "source" : "gain");
            write_coefficients(std::cout, msg);
            std::cout << ',' << player.step() << '\n';
        }
    };
    for (const auto& phase : phases) {
        schedule(a, phase.day, phase.first);
        if (phase.second)
            schedule(b, phase.day, *phase.second);
        std::array<int, 2> emitted{};
        do {
            step(phase, emitted);
        } while (player.next_time() == phase.day);
        check(emitted == std::array{1, 1}, "Expected one source and one gain emission");
    }
    schedule(a, 3., {99., 0., 0.});
    require_native(player.step_forward(), "Finalize test before scheduled event");
    check(player.finished() && sim.current_time() == end, "Wrong final time");

    const auto at = [&](double day, bool right) -> const analytic_case& {
        auto it = phases.begin();
        while (it + 1 != phases.end() && ((it + 1)->day < day || (right && (it + 1)->day == day)))
            ++it;
        return *it;
    };
    const auto evaluate = [kind](const analytic_case& phase, double day) {
        const auto [v, slope, q] = phase.expected[kind];
        const auto e = day - phase.day;
        return coefficients{v + e * (slope + e * q), slope + 2. * e * q, 2. * q};
    };
    for (int i = 0; i < 2; ++i) {
        const char* channel = i == 0 ? "source" : "gain";
        const auto& raw = capture.raws[i];
        check(raw.back().t == end, "Missing final raw observation");
        for (std::size_t j = 0; j < raw.size(); ++j) {
            const auto& [t, value, slope, curvature] = raw[j];
            const bool stable = j + 1 == raw.size() || raw[j + 1].t != t;
            const auto expected = evaluate(at(t, true), t);
            if (i == 1 && stable) {
                close(value, expected[0], "raw value");
                close(slope, expected[1], "raw slope");
                close(curvature, expected[2], "raw second derivative");
            }
            std::cout << "raw," << type << ',' << t << ',' << channel << ',' << value << ',' << slope
                      << ',' << curvature << ',' << stable;
            write_coefficients(std::cout, expected);
            std::cout << '\n';
        }
        std::size_t cursor = 0;
        const auto& points = capture.points[i];
        for (double t = 0.; t <= end; t += dt) {
            while (cursor + 1 < points.size() && points[cursor + 1].t <= t)
                ++cursor;
            const auto expected = evaluate(at(t, t == end), t)[0];
            const auto right = evaluate(at(t, true), t)[0];
            if (i == 1)
                close(points[cursor].value, expected, "native grid (left at internal knots)");
            std::cout << "grid," << type << ',' << t << ',' << channel << ',' << points[cursor].value
                      << ',' << (points[cursor].t == t) << ',' << expected << ',' << right << '\n';
        }
        if (i == 1)
            close(points.back().t, end, "final published time");
    }
}

void minimal()
{
    std::cout << std::setprecision(17);
    miniature<irt::qss3_multiplier>("qss3_multiplier", 0);
    miniature<irt::qss3_sum_2>("qss3_sum_2", 1);
    miniature<irt::qss3_wsum_2>("qss3_wsum_2", 2);
}
