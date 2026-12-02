// Standalone observation experiments. Link against the unmodified Irritator library.
#define IRRITATOR_RUNNER_ENGINE_VERSION "0.1.0"
#include "../../../web/engine/runner/graph6d.cpp"

#include <array>
#include <bit>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <map>

namespace {
constexpr auto inf = std::numeric_limits<double>::infinity();
constexpr std::array steps{0.01, 0.1, 0.5, 1.0};
using samples = std::vector<irt::raw_sample>;
using points = std::vector<irt::resampled_sample>;

struct channel {
    std::string path;
    irt::model_id model;
    irt::output_port_id port{};
    irt::interpolate_type order{};
    samples raw;
    points published;
    std::vector<std::pair<double, irt::message>> messages;
};

struct recorder final : irt::observation_sink {
    std::vector<channel> channels;
    std::map<irt::observer_id, std::size_t> observers;
    std::map<irt::output_port_id, std::size_t> ports;
    std::uint64_t digest = 14695981039346656037ull;

    void bind(irt::simulation& sim)
    {
        for (std::size_t i = 0; i < channels.size(); ++i) {
            auto& c = channels[i];
            auto& model = sim.models.get(c.model);
            c.order = irt::get_interpolate_type(model.type);
            require_native(irt::dispatch(model, [&](auto& dyn) {
                if constexpr (requires { dyn.y[0]; })
                    c.port = dyn.y[0];
                return irt::success();
            }), "Find output port");
            if (irt::is_defined(model.obs_id))
                observers.emplace(model.obs_id, i);
            if (irt::is_defined(c.port))
                ports.emplace(c.port, i);
        }
    }

    irt::status consume(const irt::observation_batch& batch) noexcept override
    {
        const auto it = observers.find(batch.id);
        if (it == observers.end())
            return irt::make_error(irt::simulation_errc::range_error);
        auto& c = channels[it->second];
        c.raw.insert(c.raw.end(), batch.raws.begin(), batch.raws.end());
        c.published.insert(c.published.end(), batch.points.begin(), batch.points.end());
        return irt::success();
    }

    void rewind(const irt::simulation&) noexcept override {}

    void hash(std::uint64_t value)
    {
        digest = (digest ^ value) * 1099511628211ull;
    }

    void run(irt::simulation& sim, irt::simulation_player& player, std::ostream* trace,
             double left, double right, std::string_view target)
    {
        while (!player.finished()) {
            require_native(player.step_forward(), "DEVS step");
            const double t = sim.current_time();
            hash(std::bit_cast<std::uint64_t>(t));
            hash(sim.immediate_models.size());
            for (const auto id : sim.immediate_models)
                hash(static_cast<std::uint64_t>(id));
            // A step that only advances the clock to the horizon leaves the
            // output arrays from the preceding step in place.
            if (sim.immediate_models.empty())
                continue;
            const bool in_window = trace && left <= t && t <= right;
            if (in_window) {
                *trace << "step," << player.step() << ',' << t << ','
                       << sim.immediate_models.size();
                for (const auto id : sim.immediate_models)
                    *trace << ',' << static_cast<std::uint64_t>(id);
                *trace << '\n';
            }
            for (std::size_t i = 0; i < sim.active_output_ports.size(); ++i) {
                const auto port = sim.active_output_ports[i];
                const auto& m = sim.active_output_messages[i];
                hash(static_cast<std::uint64_t>(port));
                for (int j = 0; j < 3; ++j)
                    hash(std::bit_cast<std::uint64_t>(m[j]));
                const auto it = ports.find(port);
                if (it == ports.end())
                    continue;
                auto& c = channels[it->second];
                c.messages.emplace_back(t, m);
                if (in_window && c.path.starts_with(target))
                    *trace << "message," << player.step() << ',' << t << ',' << c.path
                           << ',' << m[0] << ',' << m[1] << ',' << m[2] << '\n';
            }
        }
    }
};

samples coalesce(const samples& input)
{
    samples result;
    for (const auto& sample : input) {
        if (!result.empty() && result.back().t == sample.t)
            result.back() = sample;
        else
            result.push_back(sample);
    }
    return result;
}

points resample(const samples& raw, double dt, irt::interpolate_type order)
{
    irt::resampler sampler(dt, order);
    points result;
    for (const auto& s : raw) {
        sampler.tick(std::span(&s, 1), s.t);
        const auto batch = sampler.output();
        result.insert(result.end(), batch.begin(), batch.end());
        sampler.clear_outputs();
    }
    sampler.tick(std::span<const irt::raw_sample>{}, inf);
    const auto batch = sampler.output();
    result.insert(result.end(), batch.begin(), batch.end());
    return result;
}

std::vector<double> web_grid(const points& input, double step, double horizon)
{
    series output{"proof", {}, std::vector<double>(
        static_cast<std::size_t>(std::llround(horizon / step)) + 1,
        std::numeric_limits<double>::quiet_NaN())};
    const double scale = 0.1 / step;
    for (const auto& p : input)
        output.receive({p.t * scale, p.value});
    output.fill_before(horizon * scale + 2 * alignment_epsilon);
    return std::move(output.values);
}

// Replay of the native contract to expose suppressed points. Cross-check
// the complete emitted sequence with the real sink before interpreting gaps.
void trace_channel(std::ostream& out, const channel& c, double dt, double left, double right)
{
    out << "channel," << c.path << ',' << irt::ordinal(c.order) + 0
        << ',' << c.raw.size() << ',' << c.published.size() << '\n';
    for (const auto& s : c.raw)
        if (left <= s.t && s.t <= right)
            out << "raw,," << s.t << ',' << c.path << ',' << s.value
                << ',' << s.slope << ',' << s.curvature << '\n';
    const auto sealed = coalesce(c.raw);
    if (sealed.empty())
        return;
    const irt::qss_interpolator interp(c.order);
    double last = std::numeric_limits<double>::quiet_NaN();
    std::size_t published = 0;
    const auto point = [&](double t, double value) {
        const bool suppressed = last == value;
        if (left <= t && t <= right)
            out << (suppressed ? "suppressed,," : "published,,") << t << ','
                << c.path << ',' << value << '\n';
        if (!suppressed) {
            if (published >= c.published.size() ||
                t != c.published[published].t || value != c.published[published].value)
                throw std::runtime_error("Point replay differs for " + c.path);
            ++published;
            last = value;
        }
    };
    double t = sealed.front().t;
    point(t, sealed.front().value);
    t += dt;
    for (std::size_t j = 1; j < sealed.size(); ++j) {
        while (t < sealed[j].t || (j + 1 < sealed.size() && t == sealed[j].t)) {
            point(t, interp.evaluate(sealed[j - 1], sealed[j], t));
            t += dt;
        }
    }
    point(sealed.back().t, sealed.back().value);
    if (published != c.published.size())
        throw std::runtime_error("Point count differs for " + c.path);
}

// Counterfactual only. At each distinct raw date, evaluate the latest
// emitted polynomial in the observation convention. No feedback to DEVS.
samples from_messages(const channel& c)
{
    auto result = coalesce(c.raw);
    std::size_t i = 0;
    bool found = false;
    for (auto& s : result) {
        while (i < c.messages.size() && c.messages[i].first <= s.t) {
            ++i;
            found = true;
        }
        if (found) {
            const auto& [t, m] = c.messages[i - 1];
            s = irt::qss_observation(m[0], m[1], 2 * m[2], s.t, s.t - t);
        }
    }
    return result;
}

void grid_metrics(std::ostream& out, const recorder& capture, const std::vector<points>& data,
                  double dt, double step, double end, bool proposed)
{
    std::map<std::string, std::vector<double>> grids;
    std::size_t missing = 0;
    for (std::size_t i = 0; i < data.size(); ++i) {
        auto grid = web_grid(data[i], step, end);
        missing += std::count_if(grid.begin(), grid.end(), [](double v) { return !std::isfinite(v); });
        grids.emplace(capture.channels[i].path, std::move(grid));
    }
    const auto value = [&](std::string_view id, std::string_view name, std::size_t frame) {
        return grids.at("root/" + std::string(id) + "/" + std::string(name))[frame];
    };
    constexpr std::array areas{1., 2., 1.5, .8, 2.5, 3., 1.2, 2.};
    std::array maxima{0., 0., 0., 0., 0.};
    std::array worst_day{0., 0., 0., 0., 0.};
    const auto measure = [&](std::size_t k, double day, double residual) {
        if (std::abs(residual) > maxima[k]) {
            maxima[k] = std::abs(residual);
            worst_day[k] = day;
        }
    };
    for (std::size_t f = 0; f < grids.begin()->second.size(); ++f) {
        double balance = 0;
        double mass = 0;
        const double day = f * step;
        for (std::size_t i = 0; i < std::size(cells); ++i) {
            const auto c = cells[i];
            const double b = value(c, "B", f);
            const double diffusion = value(c, "diffusion", f);
            measure(0, day, value(c, "density", f) - b / areas[i]);
            measure(2, day, value(c, "derivative", f) - value(c, "growth", f) - diffusion);
            balance += diffusion;
            mass += b;
        }
        for (const auto e : edges)
            measure(1, day, value(e, "flux", f) + value(e, "reverse", f));
        measure(3, day, balance);
        measure(4, day, mass - 140);
    }
    out << "metrics," << proposed << ',' << dt << ',' << step << ',' << missing;
    for (std::size_t i = 0; i < maxima.size(); ++i)
        out << ',' << maxima[i] << ',' << worst_day[i];
    out << '\n';
    if (dt == .01 && step == .1) {
        const bool pure = end == 1000;
        const auto cell = pure ? "C0" : "C1";
        const std::size_t f = pure ? 18 : 154;
        out << "target," << proposed << ',' << f * step << ',' << cell << ','
            << value(cell, "density", f) << ',' << value(cell, "B", f) << '\n';
    }
}

void production(std::string_view scenario, int denominator, std::string_view output)
{
    const bool pure = scenario == "pure";
    const double end = pure ? 1000. : 300.;
    const double center = pure ? 1.8 : 15.4;
    const auto prefix = pure ? "root/C0/" : "root/C1/";
    const auto assets = std::filesystem::path("web/engine/runner/graph6d");
    const auto registry = irt::path(std::filesystem::absolute(assets / "components").generic_string());
    const auto project_path = irt::path(std::filesystem::absolute(
        assets / (pure ? "WeightedPure.pirt" : "Weighted.pirt")).generic_string());
    irt::journal_scope journal;
    irt::modeling modeling;
    irt::project project;
    modeling.files.write([&](auto& files) {
        auto& directory = files.registred_paths.alloc();
        directory.name = "user";
        directory.path = registry;
        files.recorded_paths.emplace_back(files.registred_paths.get_id(directory));
    });
    require_native(modeling.fill_components(), "Load registry");
    auto file = irt::file::open(project_path, irt::file_mode(irt::file_open_options::read));
    require_native(file, "Open project");
    require_native(modeling.ids.read([&](const auto& ids, auto) {
        return modeling.files.read([&](const auto& files, auto) {
            return irt::load_project(project, files, ids, *file, project_path.sv());
        });
    }), "Load project");

    recorder capture;
    irt::variable_observer* group = nullptr;
    if (denominator) {
        if (!project.variable_observers.can_alloc(1) && !project.variable_observers.grow<3, 2>(1))
            throw std::runtime_error("Could not allocate variable_observer");
        group = &project.variable_observers.alloc();
        group->timestep = {1, denominator};
    }
    const auto add = [&](std::string_view instance, std::string_view output_name) {
        irt::unique_id_path path;
        path.emplace_back("root");
        path.emplace_back(instance);
        path.emplace_back(output_name);
        const auto target = project.get_model_path(path);
        if (!target)
            throw std::runtime_error("Missing model path");
        if (group && !group->exists(group->push_back(target->first, target->second)))
            throw std::runtime_error("Missing subscription");
        capture.channels.push_back({"root/" + std::string(instance) + "/" +
                                    std::string(output_name), target->second});
    };
    for (auto c : cells)
        for (auto n : cell_outputs)
            add(c, n);
    for (auto e : edges)
        for (auto n : edge_outputs)
            add(e, n);

    require_native(project.simulation_init(modeling), "Initialize project");
    capture.bind(project.sim);
    irt::simulation_player player(project.sim);
    if (denominator)
        player.set_observation_sink(&capture);
    require_native(player.keep_history(false), "Disable history");
    require_native(player.start(), "Start player");
    std::ofstream out{std::string(output)};
    out << std::setprecision(17);
    capture.run(project.sim, player, denominator == 100 ? &out : nullptr,
                center - 1, center + .5, prefix);
    out << "run," << scenario << ',' << denominator << ',' << player.step() << ','
        << capture.digest << ',' << project.sim.current_time() << '\n';
    if (denominator) {
        const double dt = 1. / denominator;
        std::vector<points> native, proposed;
        for (const auto& c : capture.channels) {
            if (denominator == 100 && c.path.starts_with(prefix)) {
                trace_channel(out, c, dt, center - 1, center + .5);
                if (c.path.ends_with("/density")) {
                    const auto upper = std::upper_bound(c.messages.begin(), c.messages.end(), center,
                        [](double t, const auto& message) { return t < message.first; });
                    if (upper == c.messages.begin())
                        throw std::runtime_error("No density output before target");
                    const auto& [t, m] = *std::prev(upper);
                    const auto penultimate = coalesce(c.raw);
                    const auto at_t = std::find_if(penultimate.begin(), penultimate.end(),
                        [t](const auto& s) { return s.t == t; });
                    if (at_t != penultimate.end())
                        out << "target-anchor," << center << ',' << c.path << ',' << t
                            << ',' << m[0] << ',' << m[1] << ',' << m[2]
                            << ',' << at_t->value << ',' << at_t->slope << ',' << at_t->curvature
                            << ',' << irt::qss_observation(m[0], m[1], 2 * m[2],
                                                           center, center - t).value << '\n';
                }
            }
            native.push_back(c.published);
            // Leave integrators and scalar sources on their native observation.
            if (c.order == irt::interpolate_type::qss3 && !c.path.ends_with("/B") &&
                !c.messages.empty())
                proposed.push_back(resample(from_messages(c), dt, c.order));
            else
                proposed.push_back(c.published);
        }
        for (const auto step : steps) {
            grid_metrics(out, capture, native, dt, step, end, false);
            grid_metrics(out, capture, proposed, dt, step, end, true);
        }
    }
}

template<class Dynamics>
irt::model_id model_id(irt::simulation& sim, Dynamics& dyn)
{
    return sim.models.get_id(irt::get_model(dyn));
}

template<class Dynamics>
void track(irt::simulation& sim, recorder& capture, std::string name, Dynamics& dynamics)
{
    require_native(sim.observe(irt::get_model(dynamics), .25), "Observe test atom");
    capture.channels.push_back({std::move(name), model_id(sim, dynamics)});
}

void close(double actual, double expected, const char* label)
{
    if (!(std::abs(actual - expected) <= 1e-12))
        throw std::runtime_error(std::string(label) + ": " + std::to_string(actual) +
                                 " vs " + std::to_string(expected));
}

void miniature(char name, std::ostream& out, bool proposal)
{
    irt::simulation sim;
    if (!sim.models.can_alloc(12))
        throw std::runtime_error("Reserve test atoms");
    sim.limits.set_bound(0, 2.25);
    auto& first = sim.alloc<irt::qss3_priority_2>();
    auto& second = sim.alloc<irt::qss3_priority_2>();
    auto& tick_after_end = sim.alloc<irt::qss3_priority_2>();
    auto& division = sim.alloc<irt::qss3_division>();
    auto& gradient = sim.alloc<irt::qss3_wsum_2>();
    auto& conductance = sim.alloc<irt::qss3_priority_2>();
    auto& flux = sim.alloc<irt::qss3_multiplier>();
    auto& reverse = sim.alloc<irt::qss3_gain>();
    auto& sum = sim.alloc<irt::qss3_sum_2>();
    auto& tail = sim.alloc<irt::qss3_gain>();
    const auto link = [&](auto& src, auto& dst, int port) {
        require_native(sim.connect(irt::get_model(src), 0, irt::get_model(dst), port),
                       "Connect test atoms");
    };
    sim.parameters[model_id(sim, gradient)].reals[0] = 1.;
    sim.parameters[model_id(sim, gradient)].reals[1] = -1.;
    sim.parameters[model_id(sim, reverse)].reals[0] = -1.;
    recorder capture;
    const bool edge = name == 'D';
    if (edge) {
        link(first, gradient, 0);
        link(second, gradient, 1);
        link(first, sum, 0);
        link(second, sum, 1);
        link(gradient, flux, 0);
        link(conductance, flux, 1);
        link(flux, reverse, 0);
        link(reverse, tail, 0);
        link(sum, tail, 0);
        track(sim, capture, "gradient", gradient);
        track(sim, capture, "sum", sum);
        track(sim, capture, "flux", flux);
        track(sim, capture, "reverse", reverse);
    } else {
        link(first, division, 0);
        link(second, division, 1);
        link(division, tail, 0);
        track(sim, capture, "density", division);
    }
    if (name == 'F') {
        // A distinct pass-through path produces a second external transition
        // at day zero. It changes the denominator from 2 to 4.
        auto& relay = sim.alloc<irt::qss3_gain>();
        sim.parameters[model_id(sim, relay)].reals[0] = 2.;
        link(second, relay, 0);
        link(relay, division, 1);
    }
    irt::simulation_player player(sim);
    require_native(player.keep_history(false), "Disable test history");
    player.set_observation_sink(&capture);
    require_native(player.start(), "Start test player");
    capture.bind(sim);
    const auto schedule = [&](auto& src, double day, std::array<double, 3> polynomial) {
        src.value = polynomial;
        auto& model = irt::get_model(src);
        model.tn = day;
        sim.sched.reintegrate(model, day);
    };
    schedule(first, 0, name == 'A' ? std::array{20., 0., 0.}
                                  : edge ? std::array{2., 1., 1.}
                                         : std::array{10., 2., name == 'B' ? 0. : .5});
    schedule(second, 0, edge ? std::array{6., -1., 0.} : std::array{2., 0., 0.});
    schedule(conductance, 0, {.5, 0., 0.});
    schedule(tick_after_end, 3, {0., 0., 0.});
    capture.run(sim, player, &out, 0, 3, "");
    close(sim.current_time(), 2.25, "Player horizon");
    for (const auto& c : capture.channels) {
        trace_channel(out, c, .25, 0, 3);
        if (c.messages.empty())
            throw std::runtime_error("No emitted test coefficients");
        const auto& msg = c.messages.back().second;
        const auto fixed = resample(from_messages(c), .25, c.order);
        const auto grid = web_grid(c.published, .25, 2.25);
        const auto corrected = web_grid(fixed, .25, 2.25);
        const auto analytic = [&](double t) {
            if (c.path == "gradient") return -4 + 2*t + t*t;
            if (c.path == "sum") return 8 + t*t;
            if (c.path == "flux") return -2 + t + .5*t*t;
            if (c.path == "reverse") return 2 - t - .5*t*t;
            if (name == 'A') return 10.;
            if (name == 'B') return 5 + t;
            if (name == 'F') return (5 + t + .25*t*t) / 2;
            return 5 + t + .25*t*t;
        };
        close(msg[0], analytic(0), "QSS value");
        close(msg[1], (analytic(1) - analytic(-1)) / 2, "QSS slope");
        close(msg[2], (analytic(1) + analytic(-1)) / 2 - analytic(0), "QSS quadratic coefficient");
        for (std::size_t i = 0; i < grid.size(); ++i) {
            const double t = i * .25;
            close(corrected[i], analytic(t), "Polynomial observation replay");
            if (proposal)
                close(grid[i], analytic(t), "Proposal native grid");
            out << "grid,," << t << ',' << c.path << ',' << grid[i]
                << ',' << corrected[i] << ',' << analytic(t) << '\n';
        }
        const auto final = c.raw.back();
        close(final.t, 2.25, "Raw endpoint");
        if (!edge && !proposal) {
            close(final.value, analytic(0), "Scalar observation signature");
            close(final.slope, 0, "Missing division slope");
            close(final.curvature, 0, "Missing division curvature");
        }
        if (name == 'F') {
            if (c.raw.size() < 4 || c.messages.size() != 2)
                throw std::runtime_error("Missing simultaneous transitions");
            close(c.messages.front().second[0], 5., "Transient output");
            close(coalesce(c.raw).front().value, 2.5, "Stabilized raw value");
        }
    }
}

void deduplication(std::ostream& out)
{
    for (bool polynomial : {false, true}) {
        channel c{polynomial ? "polynomial" : "constant"};
        c.order = irt::interpolate_type::qss3;
        // p(t) = 4 for the constant, or (t-1)^2 from 0 to 3.
        c.raw = polynomial ? samples{{0, 1, -2, 2}, {3, 4, 4, 2}}
                           : samples{{0, 4}, {3, 4}};
        c.published = resample(c.raw, 1., c.order);
        trace_channel(out, c, 1., 0, 3);
        const auto aligned = web_grid(c.published, 1., 3.);
        for (std::size_t i = 0; i < aligned.size(); ++i) {
            const double offset = static_cast<double>(i) - 1.;
            close(aligned[i], polynomial ? offset * offset : 4., "Aligned gap");
        }
        const auto finer = web_grid(c.published, .5, 3.);
        close(finer[1], polynomial ? 1. : 4., "Grid fill at 0.5");
        out << "coverage,,0.5," << c.path << ',' << finer[1] << ','
            << (polynomial ? .25 : 4.) << '\n';
    }
    channel plateau{"polynomial with a repeated value"};
    plateau.order = irt::interpolate_type::qss3;
    plateau.raw = {{0, 1, -1.5, 1}, {3, 1, 1.5, 1}};
    plateau.published = resample(plateau.raw, 1., plateau.order);
    trace_channel(out, plateau, 1., 0, 3);
    close(web_grid(plateau.published, 1., 3.)[2], 0., "Suppressed quadratic grid point");
}

void coefficients(std::ostream& out, bool proposal)
{
    // Variable denominator and a product with two varying inputs.
    // These distinguish all the terms contributing to the second derivative.
    irt::qss1_division d1;
    irt::qss2_division d2;
    irt::qss3_division d3;
    irt::qss3_multiplier product;
    irt::qss2_gain gain2;
    irt::qss3_gain gain3;
    d1.values = {10, 2};
    d2.values = {10, 2, 2, 1};
    d3.values = {10, 2, 2, 1, .5, .25};
    product.values = {2, 5, 3, 7, 4, 11};
    gain2.k = gain3.k = -1;
    gain2.value = {2, 3};
    gain3.value = {2, 3, 4};
    const auto check = [&](std::string_view name, irt::raw_sample raw,
                           double value, double slope, double curvature) {
        out << "coefficient," << name << ',' << raw.t << ',' << raw.value
            << ',' << raw.slope << ',' << raw.curvature << '\n';
        close(raw.value, value, "Coefficient check: value");
        close(raw.slope, slope, "Coefficient check: slope");
        close(raw.curvature, curvature, "Coefficient check: curvature");
    };
    check("division-qss1", d1.observation(.5, .5), 5, 0, 0);
    check("division-qss2", d2.observation(.5, .5), proposal ? 4.25 : 5, proposal ? -1.5 : 0, 0);
    check("division-qss3", d3.observation(.5, .5), proposal ? 4.34375 : 5,
          proposal ? -1.125 : 0, proposal ? .75 : 0);
    check("multiplier-qss3", product.observation(.5, .5), proposal ? 40.25 : 35,
          proposal ? 92 : 71, proposal ? 126 : 84);
    check("gain-qss2", gain2.observation(.5, .5), -3.5, proposal ? -3 : 0, 0);
    check("gain-qss3", gain3.observation(.5, .5), -4.5, -7, -8);
}
} // namespace

int main(int argc, char** argv)
{
    try {
        if (argc == 3 && std::string_view(argv[1]) == "--graph6d")
            return run_graph6d(argv[2]);
        if (argc == 2 && (std::string_view(argv[1]) == "minimal" ||
                         std::string_view(argv[1]) == "minimal-proposal")) {
            const bool proposal = std::string_view(argv[1]) == "minimal-proposal";
            std::cout << std::setprecision(17);
            for (const char test : {'A', 'B', 'C', 'D', 'E', 'F'}) {
                std::cout << "OBS-" << test << '\n';
                if (test == 'E')
                    deduplication(std::cout);
                else
                    miniature(test, std::cout, proposal);
            }
            coefficients(std::cout, proposal);
            return 0;
        }
        if (argc == 4 && (std::string_view(argv[1]) == "pure" ||
                         std::string_view(argv[1]) == "logistic")) {
            production(argv[1], std::stoi(argv[2]), argv[3]);
            return 0;
        }
        std::cerr << "Usage: probe minimal | probe {pure|logistic} denominator trace.csv\n";
        return 2;
    } catch (const std::exception& e) {
        std::cerr << e.what() << '\n';
        return 1;
    }
}
