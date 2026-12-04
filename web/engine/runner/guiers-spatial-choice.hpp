#pragma once

#include "guiers-departure.hpp"

namespace guiers_spatial {
using guiers_departure::estimate;
using guiers_departure::model_id;
using guiers_departure::require_native;
using guiers_departure::run_error;

enum class policy { habit, proximity, catch_weight, gain };
inline constexpr const char* policies[] = {"P0", "P1", "P2", "P3"};

using memory_key = std::pair<std::string, std::string>;
struct initial_estimate { double kg; std::string provenance; };
struct adaptive_knowledge {
    double alpha;
    std::map<memory_key, initial_estimate> initial;
};

struct alternative {
    std::string zone;
    estimate expected;
    double expected_kg = 0.;
    bool boat_available = false, net_available = false, permitted = false;
    std::vector<unsigned> trips;
    double finish = 0.;
};

struct opportunity {
    std::string id, account;
    double day = 0., minimum = 0., fish_price = 0., sold_fraction = 0.;
    policy rule = policy::habit;
    unsigned habitual = 0;
    std::array<alternative, 2> alternatives;

    double gain(unsigned i) const
    {
        return (alternatives[i].expected_kg * sold_fraction) * fish_price - alternatives[i].expected.cost();
    }
};

class choices {
    enum class signal { cash, financial, decision, estimate, gain, observation, update };
    struct publication { unsigned row, alternative; signal kind; };
    struct memory_state {
        double kg;
        unsigned count = 0;
        std::optional<double> last_kg, last_day;
    };
    struct experience {
        unsigned row, alternative, microstep, count;
        double previous, observed, updated;
    };
    struct learning {
        model_id snapshot, gain, observation, updated;
        std::optional<double> estimate_kg, gain_value, observed_kg;
        unsigned read_step = 0, observation_step = 0, count_at_read = 0;
    };
    struct row {
        opportunity op;
        model_id opening, snapshot, selector;
        std::array<model_id, 2> financial;
        std::array<model_id, 3> gates;
        std::optional<double> cash;
        std::array<std::optional<bool>, 2> affordable;
        std::optional<unsigned> selected;
        unsigned read_step = 0, decision_step = 0;
        std::array<learning, 2> learning_by_zone{};
    };

public:
    explicit choices(irt::simulation& sim, const std::optional<adaptive_knowledge>& knowledge)
        : m_sim(sim), m_sink(make<irt::counter>()), m_knowledge(knowledge)
    {
        if (m_knowledge)
            for (const auto& [key, initial] : m_knowledge->initial)
                m_memory.emplace(key, memory_state{initial.kg});
    }

    unsigned add(opportunity op, double initial, bool has_previous)
    {
        const auto clock = make<irt::constant>();
        m_sim.parameters[clock].set_constant(1., op.day);
        const auto snapshot = make<irt::value_memory>();
        m_sim.parameters[snapshot].reals[0] = initial;
        auto opening = clock;
        if (has_previous) {
            opening = numeric(0, 3);
            link(clock, 0, opening, 1);
            link(opening, 0, snapshot, 0);
        }
        link(opening, 0, snapshot, 1);
        link(snapshot, 0, m_sink, 0);

        const auto filter = make<irt::candidate_filter>();
        auto& filter_parameters = m_sim.parameters[filter];
        filter_parameters.integers[0] = 7;
        filter_parameters.integers[3] = 3;
        const auto selector = make<irt::candidate_select>();
        auto& selector_parameters = m_sim.parameters[selector];
        selector_parameters.integers[0] = op.rule == policy::proximity ? 1 : 0;
        selector_parameters.integers[1] = 1; // Wait for both score and action.
        selector_parameters.integers[2] = 1; // Empty cohort emits action zero.
        selector_parameters.integers[3] = 3;
        for (int port = 0; port < 3; ++port) link(filter, port, selector, port);
        link(selector, 0, m_sink, 0);
        link(constant_on(clock, op.rule == policy::gain ? 3. : 2.), 0, filter, 3);
        if (op.rule == policy::gain) {
            const auto zero = constant_on(snapshot, 0.);
            link(zero, 0, filter, 0);
            link(zero, 0, filter, 1);
            link(clock, 0, filter, 2);
        }
        row entry{std::move(op), opening, snapshot, selector};
        for (unsigned i = 0; i < entry.op.alternatives.size(); ++i) {
            const auto& a = entry.op.alternatives[i];
            const unsigned action = i + 1;
            const auto financial = numeric(10, 1, 0., a.expected.cost() + entry.op.minimum, action);
            entry.financial[i] = financial;
            link(snapshot, 0, financial, 0);
            link(financial, 0, m_sink, 0);
            const bool eligible = a.permitted && a.boat_available && a.net_available &&
                (entry.op.rule != policy::habit || entry.op.habitual == i);
            const auto condition = eligible ? financial : constant_on(snapshot, 0., action);
            double score = 0.;
            switch (entry.op.rule) {
            case policy::habit: break;
            case policy::proximity: score = a.expected.distance; break;
            case policy::catch_weight: if (!m_knowledge) score = a.expected_kg; break;
            case policy::gain: if (!m_knowledge) score = entry.op.gain(i); break;
            }
            const auto scoring = m_knowledge ? adaptive_score(entry, i, score) :
                constant_on(snapshot, score, action);
            link(scoring, 0, filter, 0);
            link(constant_on(snapshot, action, action), 0, filter, 1);
            link(condition, 0, filter, 2);
        }

        for (unsigned action = 0; action < entry.gates.size(); ++action) {
            const auto matches = numeric(9, 1, 0., action);
            link(selector, 0, matches, 0);
            const auto gate = make<irt::candidate_filter>();
            m_sim.parameters[gate].integers[0] = 7;
            link(snapshot, 0, gate, 0);
            link(clock, 0, gate, 1);
            link(matches, 0, gate, 2);
            link(clock, 0, gate, 3);
            entry.gates[action] = gate;
        }
        const auto i = static_cast<unsigned>(m_rows.size());
        m_due.emplace(entry.op.day, i);
        m_rows.push_back(std::move(entry));
        return i;
    }

    model_id authorized(unsigned index, unsigned alternative) const
    {
        return m_rows.at(index).gates.at(alternative + 1);
    }

    void gate(unsigned index, unsigned alternative, model_id start, double identity, double day)
    {
        const auto clock = make<irt::constant>();
        m_sim.parameters[clock].set_constant(identity, day);
        m_sim.parameters[start].integers[0] = 0;
        m_sim.parameters[start].integers[1] = 3;
        link(clock, 0, start, 0);
        link(authorized(index, alternative), 0, start, 1);
    }

    void follow(unsigned next, unsigned previous, model_id settled_a, model_id settled_b)
    {
        const auto opening = m_rows.at(next).opening;
        link(settled_a, 0, opening, 0);
        link(settled_b, 0, opening, 0);
        link(m_rows.at(previous).gates[0], 0, opening, 0);
    }

    model_id learn(unsigned index, unsigned i, model_id settled, const std::vector<model_id>& quantities)
    {
        const auto before = m_models;
        const auto connections_before = m_connections;
        auto& trace = m_rows.at(index).learning_by_zone.at(i);
        auto total = quantities.at(0);
        for (unsigned q = 1; q < quantities.size(); ++q)
            total = combine(1, total, quantities[q]);
        trace.observation = combine(0, total, settled);
        const auto alpha = m_knowledge->alpha;
        auto updated = trace.observation;
        if (alpha == 0.)
            updated = combine(0, trace.snapshot, trace.observation);
        else if (alpha != 1.)
            updated = combine(1, multiply(trace.snapshot, 1. - alpha), multiply(trace.observation, alpha));
        trace.updated = make<irt::value_memory>();
        m_sim.parameters[trace.updated].integers[0] = 1;
        link(updated, 0, trace.updated, 0);
        link(trace.updated, 0, m_sink, 0);
        const auto ready = combine(0, settled, trace.updated);
        m_memory_models += m_models - before;
        m_memory_connections += m_connections - connections_before;
        return ready;
    }

    void carry(unsigned next, unsigned previous)
    {
        // The predecessor's reading carries both zones forward. Only a selected
        // and completed branch can overwrite the corresponding next snapshot.
        auto& target = m_rows.at(next);
        const auto& source = m_rows.at(previous);
        for (unsigned i = 0; i < source.op.alternatives.size(); ++i) {
            const unsigned j = source.op.alternatives[i].zone == target.op.alternatives[0].zone ? 0 : 1;
            const auto& trace = source.learning_by_zone[i];
            link(trace.snapshot, 0, target.learning_by_zone[j].snapshot, 0);
            link(trace.updated, 0, target.learning_by_zone[j].snapshot, 0);
            m_memory_connections += 2;
        }
    }

    void start()
    {
        for (unsigned i = 0; i < m_rows.size(); ++i) {
            const auto& row = m_rows[i];
            watch<irt::value_memory>(row.snapshot, i, signal::cash);
            watch<irt::candidate_select>(row.selector, i, signal::decision);
            for (unsigned a = 0; a < row.op.alternatives.size(); ++a) {
                watch<irt::event_operator>(row.financial[a], i, signal::financial, a);
                if (!m_knowledge) continue;
                const auto& trace = row.learning_by_zone[a];
                watch<irt::value_memory>(trace.snapshot, i, signal::estimate, a);
                watch<irt::event_operator>(trace.gain, i, signal::gain, a);
                watch<irt::event_operator>(trace.observation, i, signal::observation, a);
                watch<irt::value_memory>(trace.updated, i, signal::update, a);
            }
        }
    }

    template<class OnDecision>
    void step(unsigned microstep, OnDecision resolve)
    {
        for (std::size_t i = 0; i < m_sim.active_output_ports.size(); ++i) {
            const auto found = m_ports.find(m_sim.active_output_ports[i]);
            if (found == m_ports.end()) continue;
            const auto [index, a, kind] = found->second;
            auto& row = m_rows[index];
            const auto value = m_sim.active_output_messages[i][0];
            const bool after_return = kind == signal::observation || kind == signal::update;
            const auto day = after_return ? row.op.alternatives[a].finish : row.op.day;
            if (m_sim.current_time() != day || !std::isfinite(value))
                throw run_error("SPATIAL_CHOICE_PROTOCOL", "Invalid choice publication");
            switch (kind) {
            case signal::cash:
                if (row.cash) throw run_error("SPATIAL_CHOICE_PROTOCOL", "Duplicate cash reading");
                row.cash = value;
                row.read_step = microstep;
                break;
            case signal::decision:
                if (!row.affordable[0] || !row.affordable[1] || microstep <= row.read_step ||
                    (value != 0. && value != 1. && value != 2.) ||
                    m_due.erase({row.op.day, index}) != 1)
                    throw run_error("SPATIAL_CHOICE_PROTOCOL", "Duplicate or premature choice");
                row.selected = static_cast<unsigned>(value);
                row.decision_step = microstep;
                if (m_knowledge) {
                    for (const auto& trace : row.learning_by_zone)
                        if (!trace.estimate_kg || !trace.gain_value || trace.read_step >= microstep)
                            throw run_error("SPATIAL_CHOICE_PROTOCOL", "Choice precedes its knowledge reading");
                    if (*row.selected != 0)
                        m_learning_due.emplace(row.op.alternatives[*row.selected - 1].finish, index);
                }
                resolve(index, *row.selected);
                break;
            case signal::financial: {
                auto& affordable = row.affordable[a];
                if (!row.cash || affordable || microstep <= row.read_step || (value != 0. && value != 1.))
                    throw run_error("SPATIAL_CHOICE_PROTOCOL", "Invalid financial verdict");
                affordable = value == 1.;
                break;
            }
            default:
                observe_knowledge(index, a, kind, value, microstep);
                break;
            }
        }
    }

    void close(double day) const
    {
        if (!m_due.empty() && m_due.begin()->first <= day)
            throw run_error("SPATIAL_CHOICE_PROTOCOL", "Missing choice for " + m_rows[m_due.begin()->second].op.id);
        if (!m_learning_due.empty() && m_learning_due.begin()->first <= day)
            throw run_error("SPATIAL_CHOICE_PROTOCOL", "Missing learning for " + m_rows[m_learning_due.begin()->second].op.id);
    }

    template<class Writer>
    void write(Writer& writer) const
    {
        writer.Key("nativeSpatialChoice"); writer.StartObject();
        writer.Key("schemaVersion"); writer.Uint(1);
        writer.Key("provenance"); writer.String("native-devs-spatial-choice-9b.2-v1");
        writer.Key("models"); writer.Uint(m_models);
        writer.Key("connections"); writer.Uint(m_connections);
        if (m_knowledge) write_knowledge(writer);
        writer.Key("decisions"); writer.StartArray();
        for (const auto& row : m_rows) {
            const auto& op = row.op;
            const auto* rule = policies[static_cast<unsigned>(op.rule)];
            writer.StartObject();
            writer.Key("id"); writer.String(op.id.c_str());
            writer.Key("accountId"); writer.String(op.account.c_str());
            writer.Key("policy"); writer.String(rule);
            writer.Key("day"); writer.Double(op.day);
            writer.Key("cashBefore"); writer.Double(*row.cash);
            writer.Key("estimatesSource"); writer.String(op.alternatives[0].expected.provenance.c_str());
            writer.Key("habitual"); writer.String(op.habitual == 0 ? "A" : "B");
            writer.Key("minimumCash"); writer.Double(op.minimum);
            writer.Key("selected"); writer.String(*row.selected == 0 ? "stay" : *row.selected == 1 ? "A" : "B");
            const auto admissible = [&](unsigned i) {
                const auto& a = op.alternatives[i];
                return *row.affordable[i] && a.boat_available && a.net_available && a.permitted;
            };
            writer.Key("reason"); writer.String(*row.selected ? rule : op.rule == policy::habit ? "habit-unavailable" :
                !admissible(0) && !admissible(1) ? "no-admissible-zone" : "gain-not-positive");
            writer.Key("readMicrostep"); writer.Uint(row.read_step);
            writer.Key("decisionMicrostep"); writer.Uint(row.decision_step);
            writer.Key("alternatives"); writer.StartArray();
            for (unsigned i = 0; i < op.alternatives.size(); ++i) {
                const auto& a = op.alternatives[i];
                writer.StartObject();
                writer.Key("label"); writer.String(i == 0 ? "A" : "B");
                writer.Key("zone"); writer.String(a.zone.c_str());
                writer.Key("trips"); writer.StartArray();
                for (const auto trip : a.trips) writer.Uint(trip);
                writer.EndArray();
                writer.Key("distanceKm"); writer.Double(a.expected.distance);
                writer.Key("navigationHours"); writer.Double(a.expected.hours);
                const auto& trace = row.learning_by_zone[i];
                writer.Key("expectedKg"); writer.Double(trace.estimate_kg.value_or(a.expected_kg));
                writer.Key("anticipatedPrice"); writer.Double(op.fish_price);
                writer.Key("soldFraction"); writer.Double(op.sold_fraction);
                writer.Key("estimatedCost"); writer.Double(a.expected.cost());
                writer.Key("expectedGain"); writer.Double(trace.gain_value.value_or(op.gain(i)));
                if (m_knowledge) {
                    const auto& initial = m_knowledge->initial.at(key(op, i));
                    writer.Key("estimateProvenance"); writer.String(initial.provenance.c_str());
                    writer.Key("estimateOrigin"); writer.String(
                        trace.count_at_read && m_knowledge->alpha != 0. ? "learned" : "declared");
                    writer.Key("observationCount"); writer.Uint(trace.count_at_read);
                    writer.Key("estimateReadMicrostep"); writer.Uint(trace.read_step);
                    writer.Key("plannedReturnDay"); writer.Double(a.finish);
                    writer.Key("cycleStatus"); writer.String(*row.selected != i + 1 ? "cancelled" :
                        trace.observed_kg ? "completed" : "in-progress");
                }
                writer.Key("boatAvailable"); writer.Bool(a.boat_available);
                writer.Key("netAvailable"); writer.Bool(a.net_available);
                writer.Key("institutionalAllowed"); writer.Bool(a.permitted);
                writer.Key("financiallyAllowed"); writer.Bool(*row.affordable[i]);
                writer.Key("activity"); writer.String(*row.selected == i + 1 ? "activated" : "cancelled");
                writer.EndObject();
            }
            writer.EndArray(); writer.EndObject();
        }
        writer.EndArray(); writer.EndObject();
    }

private:
    static memory_key key(const opportunity& op, unsigned i)
    {
        return {op.account, op.alternatives[i].zone};
    }

    model_id adaptive_score(row& entry, unsigned i, double static_score)
    {
        const auto before = m_models;
        const auto connections_before = m_connections;
        auto& trace = entry.learning_by_zone[i];
        const auto& op = entry.op;
        trace.snapshot = make<irt::value_memory>();
        m_sim.parameters[trace.snapshot].reals[0] = m_knowledge->initial.at(key(op, i)).kg;
        link(entry.snapshot, 0, trace.snapshot, 1);
        const auto revenue = multiply(multiply(trace.snapshot, op.sold_fraction), op.fish_price);
        trace.gain = numeric(2, 1, 0., op.alternatives[i].expected.cost());
        link(revenue, 0, trace.gain, 0);
        auto score = constant_on(trace.gain, static_score, i + 1);
        if (op.rule == policy::catch_weight) {
            link(trace.snapshot, 0, score, 0);
            m_sim.parameters[score].integers[1] = 3;
        } else if (op.rule == policy::gain) {
            link(trace.gain, 0, score, 0);
            m_sim.parameters[score].integers[1] = 3;
        }
        // The historical composition already allocates one score model and link.
        m_memory_models += m_models - before - 1;
        m_memory_connections += m_connections - connections_before - 1;
        return score;
    }

    void observe_knowledge(unsigned index, unsigned a, signal kind, double value, unsigned microstep)
    {
        auto& row = m_rows[index];
        auto& trace = row.learning_by_zone[a];
        auto& memory = m_memory.at(key(row.op, a));
        if (kind == signal::estimate) {
            if (!row.cash || microstep <= row.read_step || trace.estimate_kg || value < 0. || value != memory.kg)
                throw run_error("SPATIAL_CHOICE_PROTOCOL", "Invalid or stale estimate reading");
            trace.estimate_kg = value;
            trace.read_step = microstep;
            trace.count_at_read = memory.count;
        } else if (kind == signal::gain) {
            if (!trace.estimate_kg || trace.gain_value || microstep <= trace.read_step)
                throw run_error("SPATIAL_CHOICE_PROTOCOL", "Invalid expected gain publication");
            trace.gain_value = value;
        } else if (kind == signal::observation) {
            if (row.selected != a + 1 || trace.observed_kg || value < 0.)
                throw run_error("SPATIAL_CHOICE_PROTOCOL", "Unexpected cycle observation");
            trace.observed_kg = value;
            trace.observation_step = microstep;
        } else {
            const auto day = row.op.alternatives[a].finish;
            if (row.selected != a + 1 || !trace.observed_kg || value < 0. ||
                microstep <= trace.observation_step || m_learning_due.erase({day, index}) != 1)
                throw run_error("SPATIAL_CHOICE_PROTOCOL", "Invalid estimate write");
            memory.kg = value;
            memory.last_kg = *trace.observed_kg;
            memory.last_day = day;
            ++memory.count;
            m_experiences.push_back({index, a, microstep, memory.count, *trace.estimate_kg, *trace.observed_kg, value});
        }
    }

    template<class Writer>
    void write_knowledge(Writer& writer) const
    {
        writer.Key("knowledge"); writer.StartObject();
        writer.Key("schemaVersion"); writer.Uint(1);
        writer.Key("mode"); writer.String("adaptive");
        writer.Key("alpha"); writer.Double(m_knowledge->alpha);
        writer.Key("models"); writer.Uint(m_memory_models);
        writer.Key("connections"); writer.Uint(m_memory_connections);
        writer.Key("memories"); writer.StartArray();
        for (const auto& [identity, state] : m_memory) {
            const auto& initial = m_knowledge->initial.at(identity);
            writer.StartObject();
            writer.Key("accountId"); writer.String(identity.first.c_str());
            writer.Key("zone"); writer.String(identity.second.c_str());
            writer.Key("initialKg"); writer.Double(initial.kg);
            writer.Key("provenance"); writer.String(initial.provenance.c_str());
            writer.Key("currentKg"); writer.Double(state.kg);
            writer.Key("observationCount"); writer.Uint(state.count);
            writer.Key("lastObservedKg");
            if (state.last_kg) writer.Double(*state.last_kg); else writer.Null();
            writer.Key("lastObservationDay");
            if (state.last_day) writer.Double(*state.last_day); else writer.Null();
            writer.EndObject();
        }
        writer.EndArray();
        writer.Key("updates"); writer.StartArray();
        for (const auto& e : m_experiences) {
            const auto& row = m_rows[e.row];
            const auto& a = row.op.alternatives[e.alternative];
            const auto cycle = row.op.id + (e.alternative == 0 ? ":A" : ":B");
            writer.StartObject();
            writer.Key("accountId"); writer.String(row.op.account.c_str());
            writer.Key("zone"); writer.String(a.zone.c_str());
            writer.Key("opportunityId"); writer.String(row.op.id.c_str());
            writer.Key("cycleId"); writer.String(cycle.c_str());
            writer.Key("day"); writer.Double(a.finish);
            writer.Key("observationMicrostep"); writer.Uint(row.learning_by_zone[e.alternative].observation_step);
            writer.Key("updateMicrostep"); writer.Uint(e.microstep);
            writer.Key("previousKg"); writer.Double(e.previous);
            writer.Key("observedKg"); writer.Double(e.observed);
            writer.Key("errorKg"); writer.Double(e.observed - e.previous);
            writer.Key("updatedKg"); writer.Double(e.updated);
            writer.Key("observationCount"); writer.Uint(e.count);
            writer.EndObject();
        }
        writer.EndArray();
        writer.EndObject();
    }

    template<class Dynamics>
    model_id make()
    {
        ++m_models;
        return m_sim.get_id(m_sim.alloc<Dynamics>());
    }

    model_id numeric(int op, int mask, double a = 0., double b = 0., unsigned key = 0)
    {
        const auto id = make<irt::event_operator>();
        auto& p = m_sim.parameters[id];
        p.integers[0] = op; p.integers[1] = mask;
        p.reals[0] = a; p.reals[1] = b; p.reals[3] = key + 1.;
        return id;
    }

    model_id constant_on(model_id source, double value, unsigned key = 0)
    {
        const auto id = numeric(0, 2, value, 0., key);
        link(source, 0, id, 1);
        return id;
    }

    model_id multiply(model_id source, double factor)
    {
        const auto id = numeric(3, 1, 0., factor);
        link(source, 0, id, 0);
        return id;
    }

    model_id combine(int operation, model_id a, model_id b)
    {
        const auto id = numeric(operation, 3);
        link(a, 0, id, 0);
        link(b, 0, id, 1);
        return id;
    }

    void link(model_id source, int output, model_id target, int input)
    {
        require_native(m_sim.connect(m_sim.models.get(source), output, m_sim.models.get(target), input),
                       "INITIALIZATION_ERROR", "Connect spatial choice");
        ++m_connections;
    }

    template<class Dynamics>
    void watch(model_id id, unsigned index, signal kind, unsigned alternative = 0)
    {
        m_ports.emplace(irt::get_dyn<Dynamics>(m_sim.models.get(id)).y[0], publication{index, alternative, kind});
    }

    irt::simulation& m_sim;
    unsigned m_models = 0, m_connections = 0;
    unsigned m_memory_models = 0, m_memory_connections = 0;
    model_id m_sink;
    const std::optional<adaptive_knowledge>& m_knowledge;
    std::vector<row> m_rows;
    std::set<std::pair<double, unsigned>> m_due;
    std::set<std::pair<double, unsigned>> m_learning_due;
    std::map<memory_key, memory_state> m_memory;
    std::vector<experience> m_experiences;
    std::map<irt::output_port_id, publication> m_ports;
};
}
