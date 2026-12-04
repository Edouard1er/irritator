#pragma once

#include "guiers-departure.hpp"

namespace guiers_spatial {
using guiers_departure::estimate;
using guiers_departure::model_id;
using guiers_departure::require_native;
using guiers_departure::run_error;

enum class policy { habit, proximity, catch_weight, gain };
inline constexpr const char* policies[] = {"P0", "P1", "P2", "P3"};

struct alternative {
    std::string zone;
    estimate expected;
    double expected_kg = 0.;
    bool boat_available = false, net_available = false, permitted = false;
    std::vector<unsigned> trips;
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
    enum class signal { cash, financial_a, financial_b, decision };
    struct row {
        opportunity op;
        model_id opening, snapshot, selector;
        std::array<model_id, 2> financial;
        std::array<model_id, 3> gates;
        std::optional<double> cash;
        std::array<std::optional<bool>, 2> affordable;
        std::optional<unsigned> selected;
        unsigned read_step = 0, decision_step = 0;
    };

public:
    explicit choices(irt::simulation& sim) : m_sim(sim), m_sink(make<irt::counter>()) {}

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
            case policy::catch_weight: score = a.expected_kg; break;
            case policy::gain: score = entry.op.gain(i); break;
            }
            link(constant_on(snapshot, score, action), 0, filter, 0);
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

    void start()
    {
        for (unsigned i = 0; i < m_rows.size(); ++i) {
            const auto& row = m_rows[i];
            watch<irt::value_memory>(row.snapshot, i, signal::cash);
            watch<irt::event_operator>(row.financial[0], i, signal::financial_a);
            watch<irt::event_operator>(row.financial[1], i, signal::financial_b);
            watch<irt::candidate_select>(row.selector, i, signal::decision);
        }
    }

    template<class OnDecision>
    void step(unsigned microstep, OnDecision resolve)
    {
        for (std::size_t i = 0; i < m_sim.active_output_ports.size(); ++i) {
            const auto found = m_ports.find(m_sim.active_output_ports[i]);
            if (found == m_ports.end()) continue;
            const auto [index, kind] = found->second;
            auto& row = m_rows[index];
            const auto value = m_sim.active_output_messages[i][0];
            if (m_sim.current_time() != row.op.day || !std::isfinite(value))
                throw run_error("SPATIAL_CHOICE_PROTOCOL", "Invalid choice publication");
            if (kind == signal::cash) {
                if (row.cash) throw run_error("SPATIAL_CHOICE_PROTOCOL", "Duplicate cash reading");
                row.cash = value;
                row.read_step = microstep;
            } else if (kind == signal::decision) {
                if (!row.affordable[0] || !row.affordable[1] || microstep <= row.read_step ||
                    (value != 0. && value != 1. && value != 2.) ||
                    m_due.erase({row.op.day, index}) != 1)
                    throw run_error("SPATIAL_CHOICE_PROTOCOL", "Duplicate or premature choice");
                row.selected = static_cast<unsigned>(value);
                row.decision_step = microstep;
                resolve(index, *row.selected);
            } else {
                auto& affordable = row.affordable[kind == signal::financial_a ? 0 : 1];
                if (!row.cash || affordable || microstep <= row.read_step || (value != 0. && value != 1.))
                    throw run_error("SPATIAL_CHOICE_PROTOCOL", "Invalid financial verdict");
                affordable = value == 1.;
            }
        }
    }

    void close(double day) const
    {
        if (!m_due.empty() && m_due.begin()->first <= day)
            throw run_error("SPATIAL_CHOICE_PROTOCOL", "Missing choice for " + m_rows[m_due.begin()->second].op.id);
    }

    template<class Writer>
    void write(Writer& writer) const
    {
        writer.Key("nativeSpatialChoice"); writer.StartObject();
        writer.Key("schemaVersion"); writer.Uint(1);
        writer.Key("provenance"); writer.String("native-devs-spatial-choice-9b.2-v1");
        writer.Key("models"); writer.Uint(m_models);
        writer.Key("connections"); writer.Uint(m_connections);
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
                writer.Key("expectedKg"); writer.Double(a.expected_kg);
                writer.Key("anticipatedPrice"); writer.Double(op.fish_price);
                writer.Key("soldFraction"); writer.Double(op.sold_fraction);
                writer.Key("estimatedCost"); writer.Double(a.expected.cost());
                writer.Key("expectedGain"); writer.Double(op.gain(i));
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

    void link(model_id source, int output, model_id target, int input)
    {
        require_native(m_sim.connect(m_sim.models.get(source), output, m_sim.models.get(target), input),
                       "INITIALIZATION_ERROR", "Connect spatial choice");
        ++m_connections;
    }

    template<class Dynamics>
    void watch(model_id id, unsigned index, signal kind)
    {
        m_ports.emplace(irt::get_dyn<Dynamics>(m_sim.models.get(id)).y[0], std::pair{index, kind});
    }

    irt::simulation& m_sim;
    unsigned m_models = 0, m_connections = 0;
    model_id m_sink;
    std::vector<row> m_rows;
    std::set<std::pair<double, unsigned>> m_due;
    std::map<irt::output_port_id, std::pair<unsigned, signal>> m_ports;
};
}
