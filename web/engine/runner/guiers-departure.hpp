#pragma once

#include "graph-observations.hpp"

#include <map>
#include <optional>
#include <set>

namespace guiers_departure {
using irt::model_id;
using graph_native::require_native;
using graph_native::run_error;

enum class policy { historical, cash };
enum class basis { distance, duration, unpowered };

struct estimate {
    basis mode = basis::unpowered;
    double price = 0., rate = 0., distance = 0., hours = 0., fees = 0.;
    std::string provenance;

    double cost() const
    {
        const double measure = mode == basis::duration ? hours : distance;
        return (price * rate) * measure + fees;
    }
};

struct candidate {
    std::string id, account, program;
    double day = 0., minimum = 0.;
    estimate expected;
    bool boat_available = true, net_available = true, permitted = true;
    std::vector<unsigned> trips;
};

// One finite rendezvous per opportunity. A predecessor posts its closing
// balance on either outcome, so its cancellation never leaves the next read
// waiting for a settlement that cannot occur.
class decisions {
public:
    decisions(irt::simulation& sim, policy rule) : m_sim(sim), m_policy(rule)
    {
        m_sink = make<irt::counter>();
    }

    unsigned add(candidate opportunity, double initial, bool needs_previous)
    {
        const auto clock = make<irt::constant>();
        m_sim.parameters[clock].set_constant(1., opportunity.day);
        const auto snapshot = make<irt::value_memory>();
        m_sim.parameters[snapshot].reals[0] = initial;
        auto opening = clock;
        if (needs_previous) {
            opening = numeric(0, 3);
            link(clock, 0, opening, 1);
            link(opening, 0, snapshot, 0);
        }
        link(opening, 0, snapshot, 1);

        const auto financial = numeric(10, 1);
        m_sim.parameters[financial].reals[1] = opportunity.expected.cost() + opportunity.minimum;
        link(snapshot, 0, financial, 0);
        auto condition = financial;
        if (!opportunity.permitted || !opportunity.boat_available || !opportunity.net_available ||
            m_policy == policy::historical) {
            condition = numeric(0, 2);
            m_sim.parameters[condition].reals[0] =
                opportunity.permitted && opportunity.boat_available && opportunity.net_available ? 1. : 0.;
            link(financial, 0, condition, 1);
        }

        const auto filter = make<irt::candidate_filter>();
        m_sim.parameters[filter].integers[0] = 7;
        link(snapshot, 0, filter, 0);
        link(clock, 0, filter, 1);
        link(condition, 0, filter, 2);
        link(clock, 0, filter, 3);
        const auto cancelled_cash = numeric(0, 3);
        link(snapshot, 0, cancelled_cash, 0);
        link(filter, 3, cancelled_cash, 1);
        for (const auto id : {financial, filter, cancelled_cash}) link(id, 0, m_sink, 0);
        link(filter, 3, m_sink, 0);

        const auto index = static_cast<unsigned>(m_rows.size());
        m_due.emplace(opportunity.day, index);
        m_rows.push_back({std::move(opportunity), opening, snapshot, financial, filter, cancelled_cash});
        return index;
    }

    void follow(unsigned next, unsigned previous, model_id settled)
    {
        link(settled, 0, m_rows.at(next).opening, 0);
        link(m_rows.at(previous).cancelled_cash, 0, m_rows.at(next).opening, 0);
    }

    model_id authorized(unsigned index) const { return m_rows.at(index).filter; }

    model_id departure(unsigned index, model_id clock)
    {
        const auto start = numeric(0, 3);
        gate(index, start, clock);
        return start;
    }

    void gate(unsigned index, model_id start, double signal, double day)
    {
        const auto clock = make<irt::constant>();
        m_sim.parameters[clock].set_constant(signal, day);
        auto& parameters = m_sim.parameters[start];
        parameters.integers[0] = 0;
        parameters.integers[1] = 3;
        gate(index, start, clock);
    }

    void gate(unsigned index, model_id start, model_id clock)
    {
        // Port 0 copies the scheduled trip identity, port 1 requires approval.
        link(clock, 0, start, 0);
        link(authorized(index), 0, start, 1);
    }

    void start()
    {
        for (unsigned i = 0; i < m_rows.size(); ++i) {
            const auto& row = m_rows[i];
            watch(row.snapshot, 0, i, signal_type::cash);
            watch(row.financial, 0, i, signal_type::financial);
            watch(row.filter, 0, i, signal_type::allowed);
            watch(row.filter, 3, i, signal_type::refused);
        }
    }

    template<class OnVerdict>
    void step(unsigned microstep, OnVerdict on_verdict)
    {
        for (std::size_t i = 0; i < m_sim.active_output_ports.size(); ++i) {
            const auto found = m_ports.find(m_sim.active_output_ports[i]);
            if (found == m_ports.end()) continue;
            const auto [index, signal] = found->second;
            auto& row = m_rows[index];
            const auto value = m_sim.active_output_messages[i][0];
            if (m_sim.current_time() != row.opportunity.day || !std::isfinite(value))
                throw run_error("DEPARTURE_PROTOCOL", "Invalid decision publication");
            switch (signal) {
            case signal_type::cash:
                if (row.cash) throw run_error("DEPARTURE_PROTOCOL", "Duplicate cash reading");
                row.cash = value;
                row.read_step = microstep;
                break;
            case signal_type::financial:
                if (row.financially_allowed || !row.cash || microstep <= row.read_step ||
                    (value != 0. && value != 1.))
                    throw run_error("DEPARTURE_PROTOCOL", "Invalid financial verdict");
                row.financially_allowed = value == 1.;
                break;
            case signal_type::allowed:
            case signal_type::refused:
                if (!row.financially_allowed || microstep <= row.read_step ||
                    m_due.erase({row.opportunity.day, index}) != 1)
                    throw run_error("DEPARTURE_PROTOCOL", "Duplicate or premature decision");
                row.allowed = signal == signal_type::allowed;
                row.decision_step = microstep;
                on_verdict(index, *row.allowed);
                break;
            }
        }
    }

    void close(double day) const
    {
        if (!m_due.empty() && m_due.begin()->first <= day)
            throw run_error("DEPARTURE_PROTOCOL", "Date closed without decision: " +
                m_rows[m_due.begin()->second].opportunity.id);
    }

    void finish() const
    {
        if (!m_due.empty()) throw run_error("DEPARTURE_PROTOCOL", "Missing native decision");
    }

    unsigned models() const { return m_models; }
    unsigned connections() const { return m_connections; }

    template<class Writer>
    void write(Writer& writer) const
    {
        writer.Key("nativeDeparture"); writer.StartObject();
        writer.Key("schemaVersion"); writer.Uint(1);
        writer.Key("provenance"); writer.String("native-devs-departure-9b.1-v1");
        writer.Key("policy"); writer.String(m_policy == policy::cash ? "cash-constraint" : "historical");
        writer.Key("models"); writer.Uint(m_models);
        writer.Key("connections"); writer.Uint(m_connections);
        writer.Key("decisions"); writer.StartArray();
        for (const auto& row : m_rows) {
            const auto& op = row.opportunity;
            writer.StartObject();
            writer.Key("id"); writer.String(op.id.c_str());
            writer.Key("accountId"); writer.String(op.account.c_str());
            writer.Key("programId"); writer.String(op.program.c_str());
            writer.Key("trips"); writer.StartArray();
            for (const auto index : op.trips) writer.Uint(index);
            writer.EndArray();
            writer.Key("day"); writer.Double(op.day);
            writer.Key("cashBefore"); writer.Double(*row.cash);
            writer.Key("estimatedCost"); writer.Double(op.expected.cost());
            writer.Key("estimate"); writer.StartObject();
            writer.Key("mode"); writer.String(op.expected.mode == basis::distance ? "distance" :
                op.expected.mode == basis::duration ? "duration" : "unpowered");
            writer.Key("fuelPrice"); writer.Double(op.expected.price);
            writer.Key("rate"); writer.Double(op.expected.rate);
            writer.Key("plannedDistanceKm"); writer.Double(op.expected.distance);
            writer.Key("plannedHours"); writer.Double(op.expected.hours);
            writer.Key("fees"); writer.Double(op.expected.fees);
            writer.Key("provenance"); writer.String(op.expected.provenance.c_str());
            writer.EndObject();
            writer.Key("minimumCash"); writer.Double(op.minimum);
            writer.Key("boatAvailable"); writer.Bool(op.boat_available);
            writer.Key("netAvailable"); writer.Bool(op.net_available);
            writer.Key("institutionalAllowed"); writer.Bool(op.permitted);
            writer.Key("financiallyAllowed"); writer.Bool(*row.financially_allowed);
            writer.Key("verdict"); writer.String(*row.allowed ? "authorized" : "refused");
            writer.Key("reason"); writer.String(*row.allowed ? "authorized" :
                !op.permitted ? "institution" : !op.boat_available ? "boat-unavailable" :
                !op.net_available ? "net-unavailable" : "cash");
            writer.Key("activity"); writer.String(*row.allowed ? "activated" : "cancelled");
            writer.Key("readMicrostep"); writer.Uint(row.read_step);
            writer.Key("decisionMicrostep"); writer.Uint(row.decision_step);
            writer.EndObject();
        }
        writer.EndArray(); writer.EndObject();
    }

private:
    enum class signal_type { cash, financial, allowed, refused };
    struct row {
        candidate opportunity;
        model_id opening, snapshot, financial, filter, cancelled_cash;
        std::optional<double> cash;
        std::optional<bool> financially_allowed, allowed;
        unsigned read_step = 0, decision_step = 0;
    };

    template<class Dynamics>
    model_id make()
    {
        ++m_models;
        return m_sim.get_id(m_sim.alloc<Dynamics>());
    }

    model_id numeric(int operation, int required)
    {
        const auto id = make<irt::event_operator>();
        m_sim.parameters[id].integers[0] = operation;
        m_sim.parameters[id].integers[1] = required;
        return id;
    }

    void link(model_id source, int output, model_id target, int input)
    {
        require_native(m_sim.connect(m_sim.models.get(source), output, m_sim.models.get(target), input),
                       "INITIALIZATION_ERROR", "Connect departure decision");
        ++m_connections;
    }

    void watch(model_id id, int port, unsigned index, signal_type signal)
    {
        irt::dispatch(m_sim.models.get(id), [&](const auto& dynamics) {
            if constexpr (requires { dynamics.y; }) m_ports.emplace(dynamics.y[port], std::pair{index, signal});
        });
    }

    irt::simulation& m_sim;
    policy m_policy;
    model_id m_sink;
    std::vector<row> m_rows;
    std::set<std::pair<double, unsigned>> m_due;
    std::map<irt::output_port_id, std::pair<unsigned, signal_type>> m_ports;
    unsigned m_models = 0, m_connections = 0;
};
}
