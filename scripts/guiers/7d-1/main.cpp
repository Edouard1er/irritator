// Use the same builder, exact parameter hydration and topology verification as 7A-FINAL.
#include <graph-generic.cpp>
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

// Integrate on s in [0, 1], using p(origin + h*s) = a + z(s).
// Integrating z and z*z keeps all terms (including degree six for X).
constexpr double logistic_integral(const coefficients& p, double h, double rate, double capacity)
{
    const auto [a, b, c, d] = p;
    const std::array z{b * h, (c * h) * h, ((d * h) * h) * h};
    double linear = 0., square = 0.;
    for (std::size_t i = 0; i < z.size(); ++i) {
        linear += z[i] / (i + 2);
        for (std::size_t j = 0; j < z.size(); ++j)
            square += z[i] * z[j] / (i + j + 3);
    }
    return h * rate * (a * (1. - a / capacity) + (1. - 2. * a / capacity) * linear - square / capacity);
}

// For p(h)=h³ and r=K=1, the integral on [0,1] is 1/4 - 1/7.
static_assert(logistic_integral({0., 0., 0., 1.}, 1., 1., 1.) == 0.25 - 1. / 7.);

struct reaction_integral {
    double rate, capacity;
    double sum = 0., correction = 0.;
    std::vector<polynomial> jets;

    double current(double date) const
    {
        const auto& jet = jets.back();
        return logistic_integral(jet.coefficients, date - jet.origin, rate, capacity);
    }

    void replace(const polynomial& next)
    {
        if (!jets.empty()) {
            const auto increment = current(next.origin) - correction;
            const auto total = sum + increment;
            correction = (total - sum) - increment;
            sum = total;
        }
        jets.push_back(next);
    }

    double integrated(double date) const { return sum + (current(date) - correction); }
};

struct cell_trace {
    model_id stock{};
    const irt::model* model{};
    double area{};
    double quantum_density{};
    polynomial continuous{};
    double derivative_integral{};
    double deadline{};
    double scheduled_duration{};
    double checked_through{};
    double max_gap{};
    bounds stock_bounds, density_bounds;
    emission density, reaction;
    std::optional<reaction_integral> continuous_reaction, quantized_reaction;
    std::optional<band_violation> first_violation;

    void read_stock()
    {
        const auto& d = irt::get_dyn<irt::qss3_integrator>(*model);
        continuous = {d.physical_origin, {d.X, d.u, d.mu / 2., d.pu / 3.}};
        deadline = d.physical_deadline;
        scheduled_duration = d.sigma;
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
        if (continuous_reaction) continuous_reaction->replace(continuous);
    }

    double integrated_derivative(double date) const
    {
        const auto [a, b, c, d] = continuous.coefficients;
        const auto h = date - continuous.origin;
        return derivative_integral + h * (b + h * (c + h * d));
    }
};

struct calendar_trace {
    std::uint64_t passive = 0, zero = 0, absorbed = 0, internal = 0, external = 0;
    double min_scheduled = std::numeric_limits<double>::infinity();
    double min_consumed = min_scheduled;
    double max_consumed = 0.;
    double max_rounding = 0.;

    void consume(double duration)
    {
        if (duration > 0) min_consumed = std::min(min_consumed, duration);
        max_consumed = std::max(max_consumed, duration);
    }

    void publish(const irt::qss3_integrator& stock)
    {
        const auto duration = stock.sigma;
        const auto origin = stock.physical_origin;
        const auto deadline = stock.physical_deadline;
        if (duration == std::numeric_limits<double>::infinity() && duration == deadline) {
            ++passive;
            return;
        }
        const auto sum = origin + duration;
        const auto expected = duration > 0. && sum == origin ? std::nextafter(origin, origin + 1.) : sum;
        if (!std::isfinite(duration) || duration < 0. || !std::isfinite(deadline) || deadline != expected) {
            std::ostringstream details;
            details << std::setprecision(17) << "Invalid integrator schedule: origin=" << origin
                    << ", duration=" << duration << ", deadline=" << deadline;
            throw run_error("EXECUTION_ERROR", details.str());
        }
        if (duration == 0.) ++zero;
        else min_scheduled = std::min(min_scheduled, duration);
        if (duration > 0. && sum == origin) ++absorbed;
        max_rounding = std::max(max_rounding, std::abs((deadline - origin) - duration));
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

int run_guiers_probe(const rapidjson::Value& request, const rapidjson::Value& options)
{
    const auto start = clock_type::now();
    rapidjson::Document effective;
    effective.CopyFrom(request, effective.GetAllocator());
    auto config = read_configuration(effective, 1, true);
    const auto enabled = [&](const char* key) {
        return options.HasMember(key) && options[key].IsBool() && options[key].GetBool();
    };
    const bool audit = enabled("quantumQualification");
    const bool decompose = audit && enabled("decomposeReaction");
    std::string_view calendar_cell;
    if (audit && options.HasMember("calendarCell")) {
        if (!options["calendarCell"].IsString())
            throw std::invalid_argument("Invalid calendar cell identifier");
        calendar_cell = options["calendarCell"].GetString();
    }
    if (decompose && config.populations.size() > 4)
        throw std::invalid_argument("Detailed reaction trace requires at most four populations");
    const auto frames = config.end_day * config.samples_per_day + 1;
    auto response_values = frames * (1 + (decompose ? 8 : 6) * config.populations.size() + 4 * config.edges.size());
    if (response_values > 1'000'000)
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
    std::unordered_map<irt::output_port_id, reaction_integral*> biomass_routes;
    calendar_trace calendar;
    using publication = std::array<double, 11>;
    std::vector<publication> publications;
    cell_trace* calendar_target = nullptr;
    const auto log_publication = [&](const irt::qss3_integrator& b) {
        // Keep the beginning of the selected calendar for diagnosis.
        if (publications.size() == 32) return;
        response_values += publication{}.size();
        if (response_values > 1'000'000)
            throw run_error("LIMIT_EXCEEDED", "Calendar trace exceeds the 1,000,000 value budget");
        publications.push_back({b.physical_origin, b.sigma, b.physical_deadline,
                                b.X, b.u, b.mu, b.pu, b.q, b.mq, b.pq, b.dQ});
    };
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
        const auto& integrator = irt::get_dyn<irt::qss3_integrator>(*cell.model);
        if (audit) calendar.publish(integrator);
        if (input.id == calendar_cell) {
            calendar_target = &cell;
            log_publication(integrator);
        }
        if (decompose) {
            const auto rate = input.parameters.growth;
            const auto capacity = input.parameters.kappa * cell.area;
            cell.continuous_reaction.emplace(rate, capacity).replace(cell.continuous);
            cell.quantized_reaction.emplace(rate, capacity).replace({0., {0., 0., 0., 0.}});
            biomass_routes.emplace(integrator.y[0], &*cell.quantized_reaction);
        }
        stocks.emplace(cell.stock, &cell);
        const auto growth = resolve_model(project, input.id, "growth").second;
        const auto derivative = resolve_model(project, input.id, "derivative").second;
        if (sources.at({cell.stock, 0}) != std::vector{derivative} ||
            sources.at({derivative, 0}) != std::vector{growth})
            throw std::invalid_argument("The reaction must feed the native biomass derivative");
        densities.emplace(resolve_model(project, input.id, "density").second, &cell);
        track.operator()<irt::qss3_wsum_2>(sim.models.get(growth), cell.reaction);
    }
    if (!calendar_cell.empty() && !calendar_target)
        throw std::invalid_argument("Unknown calendar cell identifier");
    for (std::size_t i = 0; i < flux.size(); ++i) {
        const auto& id = config.edges[i].id;
        track.operator()<irt::qss3_multiplier>(checked_model(project, id, "flux", irt::dynamics_type::qss3_multiplier), flux[i]);
        track.operator()<irt::qss3_gain>(checked_model(project, id, "reverse", irt::dynamics_type::qss3_gain), reverse[i]);
    }
    const auto initialized = clock_type::now();
    clock_type::duration observations{};
    std::uint64_t steps = 0, transitions = 0, messages = 0;
    double last_date = -1.;
    unsigned microsteps = 0, max_microsteps = 0;
    const bool fingerprint = audit && config.populations.size() <= 4;
    std::uint64_t trace_hash = 0xcbf29ce484222325ULL;
    const auto trace = [&](std::uint64_t word) {
        trace_hash = (trace_hash ^ word) * 0x100000001b3ULL;
    };
    const auto charge_trace = [&] {
        response_values += 5;
        if (response_values > 1'000'000)
            throw run_error("LIMIT_EXCEEDED", "Detailed trace exceeds the 1,000,000 value budget");
    };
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
        for (;;) {
            const auto next = sim.next_time();
            const auto context = [&] {
                std::ostringstream details;
                details << std::setprecision(17) << " at day " << next << ", last closed day "
                        << last_date << ", physical steps " << steps;
                return details.str();
            };
            if (std::isnan(next) || next < sim.current_time())
                throw run_error("EXECUTION_ERROR", "Invalid native event date" + context());
            if (next > date) break;
            microsteps = next == last_date ? microsteps + 1 : 1;
            if (steps == budget || microsteps > 2'000)
                throw run_error("COMPUTATION_LIMIT", "Native step budget reached" + context());
            try {
                advance_native_simulation(sim, "EXECUTION_ERROR", "Close native reaction-diffusion");
            } catch (const run_error& error) {
                throw run_error(error.code, error.what() + context(), error.category, error.native_code);
            }
            last_date = next;
            max_microsteps = std::max(max_microsteps, microsteps);
            ++steps;
            if (fingerprint) trace(std::bit_cast<std::uint64_t>(next));
            for (const auto type : sim.transitions.types()) {
                transitions += sim.transitions.models(type).size();
                if (fingerprint) {
                    trace(irt::ordinal(type));
                    trace(sim.transitions.models(type).size());
                    for (const auto id : sim.transitions.models(type)) trace(irt::ordinal(id));
                }
            }
            for (const auto id : sim.transitions.models(irt::dynamics_type::qss3_integrator))
                if (const auto found = stocks.find(id); found != stocks.end()) {
                    auto& cell = *found->second;
                    if (audit) {
                        if (next == cell.deadline) {
                            ++calendar.internal;
                            calendar.consume(cell.scheduled_duration);
                        } else {
                            ++calendar.external;
                            calendar.consume(next - cell.continuous.origin);
                        }
                        calendar.publish(irt::get_dyn<irt::qss3_integrator>(*cell.model));
                    }
                    if (&cell == calendar_target)
                        log_publication(irt::get_dyn<irt::qss3_integrator>(*cell.model));
                    if (decompose) charge_trace();
                    cell.advance_stock(next);
                }
            for (const auto id : sim.transitions.models(irt::dynamics_type::qss3_gain))
                if (const auto found = densities.find(id); found != densities.end()) {
                    auto& cell = *found->second;
                    const auto& gain = irt::get_dyn<irt::qss3_gain>(sim.models.get(id));
                    cell.check(next);
                    cell.density.replace(next, {gain.k * gain.value[0], gain.k * gain.value[1], gain.k * gain.value[2]});
                }
            messages += sim.active_output_messages.size();
            if (fingerprint) trace(sim.active_output_ports.size());
            for (std::size_t index = 0; index < sim.active_output_ports.size(); ++index) {
                const auto port = sim.active_output_ports[index];
                const auto& message = sim.active_output_messages[index];
                if (fingerprint) {
                    trace(irt::ordinal(port));
                    for (const auto scalar : message) trace(std::bit_cast<std::uint64_t>(scalar));
                }
                if (const auto found = routes.find(port); found != routes.end())
                    found->second->replace(next, message);
                if (decompose) {
                    if (const auto found = biomass_routes.find(port); found != biomass_routes.end()) {
                        charge_trace();
                        found->second->replace({next, {message[0], message[1], message[2], 0.}});
                    }
                }
            }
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
        if (decompose) {
            writer.Key("reactionIntegrals"); writer.StartArray();
            for (const auto& cell : cells)
                samples(writer, {cell.quantized_reaction->integrated(date), cell.continuous_reaction->integrated(date)});
            writer.EndArray();
        }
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
    if (decompose) {
        writer.Key("biomassJets"); writer.StartObject();
        for (std::size_t i = 0; i < cells.size(); ++i) {
            writer.Key(config.populations[i].id.c_str()); writer.StartObject();
            const auto write_jets = [&](const char* key, const reaction_integral& trajectory) {
                writer.Key(key); writer.StartArray();
                for (const auto& jet : trajectory.jets) {
                    const auto [a, b, c, d] = jet.coefficients;
                    samples(writer, {jet.origin, a, b, c, d});
                }
                writer.EndArray();
            };
            write_jets("q", *cells[i].quantized_reaction);
            write_jets("X", *cells[i].continuous_reaction);
            writer.EndObject();
        }
        writer.EndObject();
    }
    const auto end = clock_type::now();
    writer.Key("physicalSteps"); writer.Uint64(steps);
    writer.Key("transitions"); writer.Uint64(transitions);
    writer.Key("messages"); writer.Uint64(messages);
    if (calendar_target) {
        writer.Key("calendarPublications"); writer.StartObject();
        writer.Key("columns"); writer.StartArray();
        for (const auto* name : {"origin", "sigma", "deadline", "X", "u", "mu", "pu", "q", "mq", "pq", "dQ"})
            writer.String(name);
        writer.EndArray();
        writer.Key("values"); writer.StartArray();
        for (const auto& row : publications) {
            writer.StartArray();
            for (const auto entry : row) {
                if (std::isfinite(entry)) writer.Double(entry);
                else writer.Null();
            }
            writer.EndArray();
        }
        writer.EndArray();
        writer.EndObject();
    }
    if (audit) {
        writer.Key("hydratedQuantumKg"); writer.StartObject();
        for (std::size_t i = 0; i < cells.size(); ++i) {
            writer.Key(config.populations[i].id.c_str());
            writer.Double(irt::get_dyn<irt::qss3_integrator>(*cells[i].model).dQ);
        }
        writer.EndObject();
        writer.Key("calendar"); writer.StartObject();
        writer.Key("lastEventDay"); writer.Double(last_date);
        writer.Key("maxSameDateSteps"); writer.Uint(max_microsteps);
        writer.Key("passivePublications"); writer.Uint64(calendar.passive);
        writer.Key("zeroPublications"); writer.Uint64(calendar.zero);
        writer.Key("absorbedAdditions"); writer.Uint64(calendar.absorbed);
        writer.Key("internalOrConfluentTransitions"); writer.Uint64(calendar.internal);
        writer.Key("externalTransitions"); writer.Uint64(calendar.external);
        writer.Key("minPositiveScheduledDay");
        if (std::isfinite(calendar.min_scheduled)) writer.Double(calendar.min_scheduled);
        else writer.Null();
        writer.Key("minPositiveConsumedDay");
        if (std::isfinite(calendar.min_consumed)) writer.Double(calendar.min_consumed);
        else writer.Null();
        writer.Key("maxConsumedDay"); writer.Double(calendar.max_consumed);
        writer.Key("maxDateDurationDifferenceDay"); writer.Double(calendar.max_rounding);
        writer.EndObject();
        if (fingerprint) {
            const auto hash = std::to_string(trace_hash);
            writer.Key("physicalTraceFingerprint"); writer.String(hash.c_str());
        }
    }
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
