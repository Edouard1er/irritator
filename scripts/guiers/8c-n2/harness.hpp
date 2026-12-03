#pragma once

#include "state.hpp"

#include <numeric>

#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <psapi.h>
#endif

namespace n2_bench {

using clock = std::chrono::steady_clock;
using Writer = rapidjson::Writer<rapidjson::StringBuffer>;
inline double ms(clock::duration d) { return std::chrono::duration<double, std::milli>(d).count(); }

inline void values(Writer& writer, const std::vector<double>& row)
{
    writer.StartArray();
    for (const auto x : row) writer.Double(x);
    writer.EndArray();
}

inline void metric(Writer& writer, const char* key, double x)
{
    writer.Key(key);
    if (std::isfinite(x)) writer.Double(x);
    else writer.Null();
}

struct grid {
    std::vector<double> dates, masses, cells, shares, flux;

    void sample(const irt::n2_state& s, double day)
    {
        const auto columns = 4 + 6 * s.initial.size() + s.edges.size() + 3 * s.shares.size();
        if ((dates.size() + 1) * columns > 1'000'000)
            throw graph_native::run_error("OUTPUT_LIMIT", "Experimental observation budget exceeded");
        const bool inside = day < s.date;
        const double ratio = inside ? (day - s.interval_start) / (s.date - s.interval_start) : 1.;
        const auto& active = inside ? s.left_active : s.active;
        const auto factor = inside ? s.left_diffusion_factor : s.diffusion_factor;
        const auto blend = [&](const auto& a, const auto& b, size_t i) {
            return std::lerp(a[i], b[i], ratio);
        };
        const auto first = cells.size();
        dates.push_back(day);
        double total = 0, captured = 0;
        for (size_t i = 0; i < s.initial.size(); ++i) {
            const auto stock = blend(s.left.stock, s.right.stock, i);
            total += stock;
            cells.insert(cells.end(), {stock, stock / s.area[i], 0., 0., 0., stock - s.initial[i]});
        }
        for (size_t i = 0; i < s.shares.size(); ++i) {
            const auto& [net, cell, per_day] = s.shares[i];
            const auto base = first + 6 * cell;
            const auto rate = active[net] ? per_day * cells[base] : 0.;
            const auto cumulative = blend(s.left.catch_kg, s.right.catch_kg, i);
            captured += cumulative;
            shares.insert(shares.end(), {active[net] ? lengths[i] : 0., rate, cumulative});
            cells[base + 2] += shares[shares.size() - 3];
            cells[base + 3] += rate;
            cells[base + 5] += cumulative;
        }
        for (size_t i = 0; i < s.edges.size(); ++i) {
            const auto& [from, to, forward, reverse] = s.edges[i];
            const auto flow = factor * (forward * cells[first + 6 * from] - reverse * cells[first + 6 * to]);
            const auto cumulative = blend(s.left.flux_kg, s.right.flux_kg, i);
            flux.push_back(flow);
            cells[first + 6 * from + 4] -= cumulative;
            cells[first + 6 * to + 4] += cumulative;
            cells[first + 6 * from + 5] += cumulative;
            cells[first + 6 * to + 5] -= cumulative;
        }
        masses.insert(masses.end(), {total, captured, total + captured - initial_total});
    }

    std::vector<double> lengths;
    double initial_total = 0;
};

inline void interval(Writer& out, const irt::n2_state& s, double target, bool external)
{
    out.StartObject();
    metric(out, "start", s.interval_start);
    metric(out, "end", s.date);
    metric(out, "plannedDate", target);
    metric(out, "proposedDuration", s.proposed);
    metric(out, "diffusionFactor", s.left_diffusion_factor);
    out.Key("earlyInput"); out.Bool(external);
    out.Key("stock"); values(out, s.right.stock);
    out.Key("catch"); values(out, s.right.catch_kg);
    out.Key("integratedFlux"); values(out, s.right.flux_kg);
    out.Key("meanStock"); values(out, s.mean);
    out.Key("rate"); values(out, s.rate);
    out.Key("flow"); values(out, s.flux_rate);
    out.EndObject();
}

inline size_t peak_memory()
{
#ifdef _WIN32
    PROCESS_MEMORY_COUNTERS counters{};
    if (K32GetProcessMemoryInfo(GetCurrentProcess(), &counters, sizeof(counters)))
        return counters.PeakWorkingSetSize;
#endif
    return 0;
}

inline uint64_t audit_packets(const irt::simulation& sim, const irt::n2_conservative& atom)
{
    const auto& s = *atom.state;
    size_t committed = 0, catches = 0, flows = 0;
    for (size_t i = 0; i < sim.active_output_ports.size(); ++i) {
        const auto port = sim.active_output_ports[i];
        const auto& packet = sim.active_output_messages[i];
        if (port == atom.y[0]) {
            if (packet[0] != s.date || packet[1] != s.interval_start) return 0;
            ++committed;
        } else if (port == atom.y[1]) {
            if (catches >= s.capture.size() || packet[0] != s.capture[catches] ||
                packet[1] != static_cast<double>(catches) || packet[2] != s.rate[catches]) return 0;
            ++catches;
        } else if (port == atom.y[2]) {
            if (flows >= s.flux.size() || packet[0] != s.flux[flows] ||
                packet[1] != static_cast<double>(flows) || packet[2] != s.flux_rate[flows]) return 0;
            ++flows;
        }
    }
    if (committed != 1 || catches != s.capture.size() || flows != s.flux.size()) return 0;
    return committed + catches + flows;
}

} // namespace n2_bench

inline int run_n2(irt::simulation& sim, const guiers_coupled::configuration& config,
                  const rapidjson::Value& request, double end, const std::vector<irt::model_id>& nets,
                  const std::map<irt::model_id, std::pair<unsigned, unsigned>>& navigation,
                  const std::map<irt::model_id, unsigned>& net_watches,
                  size_t expected_operations, n2_bench::clock::time_point started)
{
    using namespace n2_bench;
    using graph_native::require_native;
    using graph_native::run_error;
    irt::n2_state state;
    state.end = end;
    state.active.resize(nets.size());
    auto flag = [&](const char* key) {
        if (!request.HasMember(key)) return false;
        if (!request[key].IsBool()) throw std::invalid_argument(key);
        return request[key].GetBool();
    };
    const bool trace = flag("traceIntervals");
    state.transfer_ports = flag("transferPorts");
    if (request.HasMember("courant")) {
        const auto& c = request["courant"];
        if (!c.IsNumber() || (c.GetDouble() != 0.04 && c.GetDouble() != 0.02 && c.GetDouble() != 0.01))
            throw std::invalid_argument("Courant must be 0.04, 0.02 or 0.01");
        state.courant = c.GetDouble();
    }
    grid observations;
    for (const auto& cell : config.cells) {
        state.area.push_back(cell.area);
        state.initial.push_back(cell.initial);
        observations.initial_total += cell.initial;
    }
    for (const auto& edge : config.edges)
        state.edges.push_back({edge.from, edge.to, edge.conductance / state.area[edge.from], edge.conductance / state.area[edge.to]});
    for (const auto& share : config.shares) {
        state.shares.push_back({share.net, share.cell, share.length * share.beta / state.area[share.cell]});
        observations.lengths.push_back(share.length);
    }
    state.prepare();
    const unsigned model_count = static_cast<unsigned>(navigation.size() + nets.size() + 4);
    if (!sim.grow_models_to(static_cast<int>(model_count + 2)) ||
        !sim.grow_connections_to(static_cast<int>(navigation.size() + nets.size() * 4 + 10)))
        throw run_error("MEMORY_LIMIT", "Reserve experimental links");
    auto& atom = sim.alloc<irt::n2_conservative>();
    atom.x.resize(nets.size() + 2);
    atom.state = &state;
    const auto id = sim.get_id(atom);
    const auto connect = [&](irt::model_id source, int port, irt::model_id sink, int input) {
        require_native(sim.connect(sim.models.get(source), port, sim.models.get(sink), input),
                       "INITIALIZATION_ERROR", "Connect experimental model");
    };
    for (size_t i = 0; i < nets.size(); ++i) {
        connect(nets[i], 0, id, static_cast<int>(i));
        connect(nets[i], 2, id, static_cast<int>(i));
        connect(nets[i], 1, id, static_cast<int>(nets.size()));
    }
    if (request.HasMember("diffusionEvent")) {
        const auto& event = request["diffusionEvent"];
        if (state.edges.empty() || !event.IsObject() || !event.HasMember("day") || !event.HasMember("factor") ||
            !event["day"].IsNumber() || !event["factor"].IsNumber()) throw std::invalid_argument("Invalid diffusionEvent");
        const auto day = event["day"].GetDouble();
        const auto factor = event["factor"].GetDouble();
        if (!(day >= 0 && day <= end && factor >= 0 && factor <= 1)) throw std::invalid_argument("Invalid diffusionEvent");
        auto& source = sim.alloc<irt::constant>();
        const auto source_id = sim.get_id(source);
        sim.parameters[source_id].set_constant(factor, day);
        connect(source_id, 0, id, static_cast<int>(nets.size() + 1));
    }
    auto& sink = sim.alloc<irt::counter>();
    const auto sink_id = sim.get_id(sink);
    for (int port = 0; port < (state.transfer_ports ? 3 : 1); ++port) connect(id, port, sink_id, 0);
    require_native(sim.initialize(), "INITIALIZATION_ERROR", "Initialize experimental simulation");
    for (const auto& [net, _] : net_watches) require_native(sim.watch(net), "OBSERVATION_ERROR", "Watch HSM");
    for (const auto& [stage, _] : navigation) require_native(sim.watch(stage), "OBSERVATION_ERROR", "Watch navigation");
    const auto constructed = clock::now();

    std::vector<double> dates = config.observation_days;
    for (unsigned i = 0; i * config.step < end; ++i) dates.push_back(i * config.step);
    dates.push_back(end);
    std::ranges::sort(dates);
    dates.erase(std::unique(dates.begin(), dates.end()), dates.end());
    std::vector<std::array<double, 3>> operations, nav;
    rapidjson::StringBuffer intervals;
    Writer trace_writer(intervals);
    trace_writer.StartArray();
    double previous = -1;
    bool changed = false;
    unsigned calls = 0, same_date = 0, max_same_date = 0, transitions = 0;
    uint64_t delivered = 0, audited_packets = 0;
    size_t next_sample = 0;
    clock::duration coordinator{}, collection{}, trace_serialization{};
    while (sim.next_time() <= end) {
        const auto tick = sim.next_time();
        same_date = tick == previous ? same_date + 1 : 1;
        max_same_date = std::max(max_same_date, same_date);
        if (calls == 500'000 || same_date > 2'000) { state.failure = "COORDINATOR_LIMIT"; break; }
        ++calls;
        previous = tick;
        const auto before = clock::now();
        const auto steps = state.steps;
        const auto publications = state.publications;
        const auto deadline = atom.deadline;
        const auto inputs = state.input_messages;
        const auto status = sim.run();
        const auto after = clock::now();
        coordinator += after - before;
        if (status.has_error()) {
            if (!state.failure) state.failure = "ENGINE_ERROR";
            break;
        }
        for (const auto type : sim.transitions.types()) transitions += static_cast<unsigned>(sim.transitions.models(type).size());
        delivered += sim.deliveries.size();
        if (state.transfer_ports && state.publications != publications) {
            const auto audited = audit_packets(sim, atom);
            if (!audited) { state.failure = "INVALID_TRANSFER_PACKET"; break; }
            audited_packets += audited;
        }
        if (state.steps != steps) {
            while (next_sample < dates.size() && dates[next_sample] < tick) observations.sample(state, dates[next_sample++]);
            if (trace) {
                const auto before_trace = clock::now();
                interval(trace_writer, state, deadline, tick < deadline);
                trace_serialization += clock::now() - before_trace;
            }
        }
        changed |= state.input_messages != inputs;
        for (const auto& event : sim.watched_events()) {
            const auto net = net_watches.find(event.mdl);
            if (net != net_watches.end()) operations.push_back({event.t, static_cast<double>(net->second), static_cast<double>(event.port)});
            else {
                const auto [travel, stage] = navigation.at(event.mdl);
                nav.push_back({event.t, static_cast<double>(travel), static_cast<double>(stage)});
            }
        }
        sim.clear_watched_events();
        // A navigation-only bag can fall on the observation grid without
        // advancing ecology. The next committed interval supplies that sample.
        if (sim.next_time() > tick && state.date == tick) {
            const bool scheduled_sample = next_sample < dates.size() && dates[next_sample] == tick;
            if (scheduled_sample || changed) observations.sample(state, tick);
            if (scheduled_sample) ++next_sample;
            changed = false;
        }
        collection += clock::now() - after;
    }
    trace_writer.EndArray();
    if (!state.failure && (state.date != end || next_sample != dates.size() || operations.size() != expected_operations ||
        nav.size() != navigation.size() || static_cast<uint64_t>(sink.event_number) != state.output_messages ||
        state.publications != state.steps)) state.failure = "INCOMPLETE_RUN";
    require_native(sim.finalize(), "EXECUTION_ERROR", "Finalize experimental simulation");

    const auto serialize = clock::now();
    rapidjson::StringBuffer output;
    Writer writer(output);
    writer.StartObject();
    writer.Key("status"); writer.String(state.failure ? state.failure : "finished");
    metric(writer, "finalDate", state.date);
    writer.Key("netEmissions"); writer.StartArray();
    std::ranges::sort(operations);
    for (const auto& row : operations) { writer.StartArray(); for (double x : row) writer.Double(x); writer.EndArray(); }
    writer.EndArray();
    writer.Key("emissions"); writer.StartArray();
    std::ranges::sort(nav);
    for (const auto& row : nav) { writer.StartArray(); for (double x : row) writer.Double(x); writer.EndArray(); }
    writer.EndArray();
    writer.Key("coupled"); writer.StartObject();
    writer.Key("dates"); values(writer, observations.dates);
    writer.Key("mass"); values(writer, observations.masses);
    writer.Key("cells"); values(writer, observations.cells);
    writer.Key("shares"); values(writer, observations.shares);
    writer.Key("flux"); values(writer, observations.flux);
    writer.EndObject();
    writer.Key("intervals"); writer.RawValue(intervals.GetString(), intervals.GetSize(), rapidjson::kArrayType);
    writer.Key("metrics"); writer.StartObject();
    metric(writer, "courant", state.courant);
    metric(writer, "maxCourant", state.max_courant);
    metric(writer, "minStock", state.min_stock);
    metric(writer, "minPositiveStock", state.min_positive);
    metric(writer, "minMeanDensity", state.min_mean_density);
    metric(writer, "minServedRate", state.min_rate);
    metric(writer, "minStep", state.min_step);
    metric(writer, "maxStep", state.max_step);
    metric(writer, "massResidual", state.max_global);
    metric(writer, "localResidual", state.max_local);
    metric(writer, "ownLocalScaledResidual", state.max_scaled_local);
    metric(writer, "ownScaledStepResidual", state.max_scaled_step);
    metric(writer, "componentScaledResidual", state.max_component_residual);
    metric(writer, "steps", state.steps);
    metric(writer, "stages", state.stages);
    metric(writer, "directedStageTransfers", static_cast<double>(state.stage_transfers));
    metric(writer, "guards", state.guards);
    metric(writer, "cuts", state.cuts);
    metric(writer, "confluences", state.confluences);
    metric(writer, "positiveConfluences", state.positive_confluences);
    metric(writer, "downwardProjections", state.projections);
    metric(writer, "inputMessages", state.input_messages);
    metric(writer, "outputMessages", state.output_messages);
    metric(writer, "auditedPackets", static_cast<double>(audited_packets));
    metric(writer, "sinkMessages", static_cast<double>(sink.event_number));
    metric(writer, "calls", calls);
    metric(writer, "maxCallsAtDate", max_same_date);
    metric(writer, "transitions", transitions);
    metric(writer, "atomTransitions", state.atom_transitions);
    metric(writer, "deliveredMessages", static_cast<double>(delivered));
    metric(writer, "constructionMs", ms(constructed - started));
    metric(writer, "numericalMs", ms(state.numerical));
    metric(writer, "coordinatorMsExcludingNumerical", ms(coordinator - state.numerical));
    metric(writer, "collectionMs", ms(collection - trace_serialization));
    metric(writer, "serializationMs", ms(clock::now() - serialize + trace_serialization));
    metric(writer, "wallMs", ms(clock::now() - started));
    metric(writer, "peakWorkingSetBytes", static_cast<double>(peak_memory()));
    writer.EndObject();
    writer.EndObject();
    std::cout << output.GetString() << '\n';
    return state.failure ? 2 : 0;
}
