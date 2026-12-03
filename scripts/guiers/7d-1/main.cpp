// Use the same builder, exact parameter hydration and topology verification as 7A-FINAL.
#include "graph-generic.cpp"
#include "guiers-coupled.hpp"

#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#include <psapi.h>
#endif

namespace {
using guiers_coupled::polynomial;
using guiers_coupled::edge;
using irt::model_id;

using coefficients = std::array<double, 4>;

double value(const polynomial& segment, double date)
{
    const auto [a, b, c, d] = segment.coefficients;
    const auto h = date - segment.origin;
    return ((d * h + c) * h + b) * h + a;
}

double maximum(const polynomial& segment, double end)
{
    auto opposite = segment;
    for (auto& coefficient : opposite.coefficients)
        coefficient = -coefficient;
    return -opposite.minimum(end);
}

struct bounds {
    double low = std::numeric_limits<double>::infinity();
    double high = -low;

    void extend(const polynomial& p, double end)
    {
        const auto min = p.minimum(end);
        const auto max = maximum(p, end);
        if (!std::isfinite(min) || !std::isfinite(max))
            throw run_error("NUMERICAL_DOMAIN", "Non-finite native segment");
        low = std::min(low, min);
        high = std::max(high, max);
    }
};

struct emission {
    edge cumulative{};
    bounds extrema;

    polynomial segment() const
    {
        const auto [a, b, c] = cumulative.jet;
        return {cumulative.origin, {a, b, c, 0.}};
    }

    void replace(double date, const irt::message& message)
    {
        if (date > cumulative.origin) extrema.extend(segment(), date);
        cumulative.integral = cumulative.integrated(date);
        cumulative.origin = date;
        cumulative.jet = {message[0], message[1], message[2]};
    }
};

struct band_violation {
    double from, to, error, deadline;
    coefficients jet;
    std::array<double, 3> density;
};

struct cell_trace {
    model_id stock{};
    const irt::model* model{};
    double area{};
    double quantum_density{};
    polynomial continuous{};
    double derivative_integral{};
    double deadline{};
    double checked_through{};
    double max_gap{};
    bounds stock_bounds, density_bounds;
    emission density, reaction;
    std::optional<band_violation> first_violation;

    void read_stock()
    {
        const auto& d = irt::get_dyn<irt::qss3_integrator>(*model);
        continuous = {d.physical_origin, {d.X, d.u, d.mu / 2., d.pu / 3.}};
        deadline = d.physical_deadline;
    }

    void check(double date)
    {
        if (date <= checked_through) return;
        const auto h = checked_through - continuous.origin;
        const auto [a, b, c, d] = continuous.coefficients;
        const auto stock = polynomial{checked_through,
            {value(continuous, checked_through), b + h * (2. * c + 3. * d * h),
             c + 3. * d * h, d}};
        stock_bounds.extend(stock, date);
        const auto age = checked_through - density.cumulative.origin;
        const auto [q, m, p] = density.cumulative.jet;
        const auto quantized = polynomial{checked_through,
            {q + age * (m + age * p), m + 2. * age * p, p, 0.}};
        density_bounds.extend(quantized, date);
        const auto gap = polynomial{checked_through,
            {stock.coefficients[0] / area - quantized.coefficients[0],
             stock.coefficients[1] / area - quantized.coefficients[1],
             stock.coefficients[2] / area - p, d / area}};
        const auto error = std::max(-gap.minimum(date), maximum(gap, date));
        max_gap = std::max(max_gap, error);
        if (!first_violation && error > quantum_density + 1e-9 * std::max(1., std::abs(quantized.coefficients[0])))
            first_violation = band_violation{checked_through, date, error, deadline,
                                            stock.coefficients, density.cumulative.jet};
        checked_through = date;
    }

    void advance_stock(double date)
    {
        check(date);
        const auto [a, b, c, d] = continuous.coefficients;
        const auto h = date - continuous.origin;
        derivative_integral += h * (b + h * (c + h * d));
        read_stock();
    }

    double integrated_derivative(double date) const
    {
        const auto [a, b, c, d] = continuous.coefficients;
        const auto h = date - continuous.origin;
        return derivative_integral + h * (b + h * (c + h * d));
    }
};

void samples(json_writer& writer, std::initializer_list<double> values)
{
    writer.StartArray();
    for (const auto x : values) {
        if (!std::isfinite(x))
            throw run_error("NUMERICAL_DOMAIN", "Non-finite native observation");
        writer.Double(x);
    }
    writer.EndArray();
}
} // namespace

int run_guiers_probe(const rapidjson::Value& request, const rapidjson::Value&)
{
    const auto start = clock_type::now();
    rapidjson::Document effective;
    effective.CopyFrom(request, effective.GetAllocator());
    auto config = read_configuration(effective, 1, true);
    const auto frames = config.end_day * config.samples_per_day + 1;
    if (frames * (1 + 6 * config.populations.size() + 4 * config.edges.size()) > 1'000'000)
        throw std::invalid_argument("Qualification output exceeds 1,000,000 values");
    rapidjson::StringBuffer graph, pirt;
    json_writer graph_writer(graph), pirt_writer(pirt);
    write_irt(graph_writer, config);
    write_pirt(pirt_writer, config);
    irt::journal_scope journal;
    irt::modeling modeling;
    irt::project project;
    load_registry(modeling, find_assets(true));
    load_graph(modeling, project, {graph.GetString(), graph.GetSize()}, {pirt.GetString(), pirt.GetSize()});
    apply_parameters(project, config);
    project.variable_observers.begin()->clear();
    require_native(project.simulation_init(modeling), "INITIALIZATION_ERROR", "Initialize historical Cell and Edge");
    int couplings = 0;
    verify_project(project, config, couplings);
    int counted_couplings = 0;
    const auto sources = incoming_connections(project.sim, counted_couplings);
    auto& sim = project.sim;
    sim.limits.set_bound(0., std::nextafter(double(config.end_day), std::numeric_limits<double>::infinity()));

    std::vector<cell_trace> cells(config.populations.size());
    std::vector<emission> flux(config.edges.size()), reverse(config.edges.size());
    std::unordered_map<model_id, cell_trace*> stocks;
    std::unordered_map<model_id, cell_trace*> densities;
    std::unordered_map<irt::output_port_id, emission*> routes;
    const auto track = [&]<class Dynamics>(const irt::model& model, emission& target) {
        routes.emplace(irt::get_dyn<Dynamics>(model).y[0], &target);
    };
    for (std::size_t i = 0; i < cells.size(); ++i) {
        auto& cell = cells[i];
        const auto& input = config.populations[i];
        cell.stock = resolve_model(project, input.id, "B").second;
        cell.model = &sim.models.get(cell.stock);
        cell.area = input.parameters.area;
        cell.quantum_density = input.quantum / cell.area;
        cell.read_stock();
        stocks.emplace(cell.stock, &cell);
        const auto growth = resolve_model(project, input.id, "growth").second;
        const auto derivative = resolve_model(project, input.id, "derivative").second;
        if (sources.at({cell.stock, 0}) != std::vector{derivative} ||
            sources.at({derivative, 0}) != std::vector{growth})
            throw std::invalid_argument("The reaction must feed the native biomass derivative");
        densities.emplace(resolve_model(project, input.id, "density").second, &cell);
        track.operator()<irt::qss3_wsum_2>(sim.models.get(growth), cell.reaction);
    }
    for (std::size_t i = 0; i < flux.size(); ++i) {
        const auto& id = config.edges[i].id;
        track.operator()<irt::qss3_multiplier>(checked_model(project, id, "flux", irt::dynamics_type::qss3_multiplier), flux[i]);
        track.operator()<irt::qss3_gain>(checked_model(project, id, "reverse", irt::dynamics_type::qss3_gain), reverse[i]);
    }
    const auto initialized = clock_type::now();
    clock_type::duration observations{};
    std::uint64_t steps = 0, transitions = 0, messages = 0;
    double last_date = -1.;
    unsigned microsteps = 0;
    const auto budget = qualification_enabled(config) ? qualification_step_budget : default_step_budget;
    rapidjson::StringBuffer output;
    json_writer writer(output);
    writer.StartObject();
    writer.Key("coreSha256"); writer.String(IRRITATOR_RUNNER_QSS_CORE_SHA256);
    writer.Key("engineArchiveSha256"); writer.String(QUALIFICATION_ENGINE_SHA256);
    writer.Key("models"); writer.Uint64(sim.models.ssize());
    writer.Key("couplings"); writer.Int(couplings);
    writer.Key("frames"); writer.StartArray();
    for (int frame = 0; frame < frames; ++frame) {
        const auto date = double(frame) / config.samples_per_day;
        while (sim.next_time() <= date) {
            const auto next = sim.next_time();
            microsteps = next == last_date ? microsteps + 1 : 1;
            if (!std::isfinite(next) || next < sim.current_time())
                throw run_error("EXECUTION_ERROR", "Invalid native event date");
            if (steps == budget || microsteps > 2'000)
                throw run_error("COMPUTATION_LIMIT", "Native step budget reached at " + std::to_string(next));
            last_date = next;
            advance_native_simulation(sim, "EXECUTION_ERROR", "Close native reaction-diffusion");
            ++steps;
            for (const auto type : sim.transitions.types())
                transitions += sim.transitions.models(type).size();
            for (const auto id : sim.transitions.models(irt::dynamics_type::qss3_integrator))
                if (const auto found = stocks.find(id); found != stocks.end())
                    found->second->advance_stock(next);
            for (const auto id : sim.transitions.models(irt::dynamics_type::qss3_gain))
                if (const auto found = densities.find(id); found != densities.end()) {
                    auto& cell = *found->second;
                    const auto& gain = irt::get_dyn<irt::qss3_gain>(sim.models.get(id));
                    cell.check(next);
                    cell.density.replace(next, {gain.k * gain.value[0], gain.k * gain.value[1], gain.k * gain.value[2]});
                }
            messages += sim.active_output_messages.size();
            for (std::size_t index = 0; index < sim.active_output_ports.size(); ++index)
                if (const auto found = routes.find(sim.active_output_ports[index]); found != routes.end())
                    found->second->replace(next, sim.active_output_messages[index]);
        }
        const auto before = clock_type::now();
        writer.StartObject();
        writer.Key("day"); writer.Double(date);
        writer.Key("cells"); writer.StartArray();
        for (const auto& cell : cells)
            samples(writer, {value(cell.continuous, date), value(cell.density.segment(), date),
                             value(cell.reaction.segment(), date), cell.reaction.cumulative.integrated(date),
                             cell.integrated_derivative(date)});
        writer.EndArray();
        writer.Key("edges"); writer.StartArray();
        for (std::size_t i = 0; i < flux.size(); ++i)
            samples(writer, {value(flux[i].segment(), date), flux[i].cumulative.integrated(date),
                             value(reverse[i].segment(), date), reverse[i].cumulative.integrated(date)});
        writer.EndArray();
        writer.EndObject();
        observations += clock_type::now() - before;
    }
    writer.EndArray();
    writer.Key("segments"); writer.StartObject();
    for (std::size_t i = 0; i < cells.size(); ++i) {
        auto& cell = cells[i];
        cell.check(config.end_day);
        cell.reaction.extrema.extend(cell.reaction.segment(), config.end_day);
        writer.Key(config.populations[i].id.c_str()); writer.StartObject();
        writer.Key("stock"); samples(writer, {cell.stock_bounds.low, cell.stock_bounds.high});
        writer.Key("density"); samples(writer, {cell.density_bounds.low, cell.density_bounds.high});
        writer.Key("reaction"); samples(writer, {cell.reaction.extrema.low, cell.reaction.extrema.high});
        writer.Key("gap"); writer.Double(cell.max_gap);
        if (cell.first_violation) {
            const auto& issue = *cell.first_violation;
            writer.Key("firstViolation"); writer.StartObject();
            writer.Key("interval"); samples(writer, {issue.from, issue.to});
            writer.Key("gap"); writer.Double(issue.error);
            writer.Key("deadline");
            if (std::isfinite(issue.deadline)) writer.Double(issue.deadline);
            else writer.Null();
            writer.Key("stock"); samples(writer, {issue.jet[0], issue.jet[1], issue.jet[2], issue.jet[3]});
            writer.Key("density"); samples(writer, {issue.density[0], issue.density[1], issue.density[2]});
            writer.EndObject();
        }
        writer.EndObject();
    }
    writer.EndObject();
    writer.Key("fluxBounds"); writer.StartArray();
    for (auto& signal : flux) {
        signal.extrema.extend(signal.segment(), config.end_day);
        samples(writer, {signal.extrema.low, signal.extrema.high});
    }
    writer.EndArray();
    const auto end = clock_type::now();
    writer.Key("physicalSteps"); writer.Uint64(steps);
    writer.Key("transitions"); writer.Uint64(transitions);
    writer.Key("messages"); writer.Uint64(messages);
    using milliseconds = std::chrono::duration<double, std::milli>;
    writer.Key("buildMs"); writer.Double(milliseconds(initialized - start).count());
    writer.Key("observationMs"); writer.Double(milliseconds(observations).count());
    writer.Key("nativeAndSegmentMs"); writer.Double(milliseconds(end - initialized - observations).count());
#ifdef _WIN32
    PROCESS_MEMORY_COUNTERS memory{};
    if (GetProcessMemoryInfo(GetCurrentProcess(), &memory, sizeof memory)) {
        writer.Key("peakWorkingSetBytes"); writer.Uint64(memory.PeakWorkingSetSize);
    }
#endif
    writer.EndObject();
    return output_json(output);
}
