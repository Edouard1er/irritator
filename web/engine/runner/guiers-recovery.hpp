#pragma once

#include <unordered_set>

namespace guiers_coupled {
using irt::model_id;
using graph_native::require_native;
using graph_native::run_error;

struct recovery_configuration {
    unsigned boat_count;
    std::vector<unsigned> net_boats;

    unsigned model_budget(std::size_t shares) const
    {
        return static_cast<unsigned>(boat_count + 5 * net_boats.size() + 2 * shares);
    }

    unsigned frame_width() const
    {
        return static_cast<unsigned>(net_boats.size() + boat_count + 3);
    }
};

// The data path is HSM -> dated QSS reads -> sum -> difference -> both ledgers.
// The collector below observes the path and audits the postings at quiescence.
class recovery {
public:
    recovery(irt::simulation& sim, const recovery_configuration& config,
             const std::vector<model_id>& nets,
             const std::vector<std::vector<model_id>>& sources)
        : m_sim(sim)
    {
        for (unsigned i = 0; i < config.boat_count; ++i)
            m_boats.push_back(alloc<irt::counter>());
        for (unsigned i = 0; i < nets.size(); ++i) {
            const auto sum = alloc<irt::campaign_aggregate>();
            sim.parameters[sum].integers[0] = 2;
            sim.parameters[sum].integers[3] = std::max<std::size_t>(1, sources[i].size());

            const auto barrier = alloc<irt::event_operator>();
            sim.parameters[barrier].integers[1] = 0;
            sim.parameters[barrier].reals[0] = static_cast<double>(sources[i].size());
            on_operation(nets[i], barrier, 2);
            connect(barrier, 0, sum, 1);

            for (unsigned key = 0; key < sources[i].size(); ++key) {
                const auto tag = alloc<irt::event_tag>();
                sim.parameters[tag].reals[0] = key;
                on_operation(nets[i], tag, 0);
                const auto observer = alloc<irt::state_observer>();
                // The engine materializes the observation_request/reply links.
                connect(sources[i][key], 0, observer, 0);
                connect(tag, 0, observer, 1);
                connect(observer, 0, sum, 0);
            }

            const auto checkpoint = alloc<irt::value_memory>();
            sim.parameters[checkpoint].integers[0] = 1; // publish the new checkpoint
            const auto difference = alloc<irt::event_operator>();
            sim.parameters[difference].integers[0] = 2; // A - B
            sim.parameters[difference].integers[2] = 0; // only compute on command
            connect(sum, 0, checkpoint, 0);
            connect(sum, 0, difference, 0);
            connect(sum, 0, difference, 2);
            // The new checkpoint arrives one microstep after the subtraction.
            connect(checkpoint, 0, difference, 1);
            const auto debits = alloc<irt::counter>();
            connect(difference, 0, debits, 0);
            connect(difference, 0, m_boats[config.net_boats[i]], 0);
            m_nets.push_back({ difference, debits });
            connections += 2 * sources[i].size(); // materialized request and reply
        }
    }

    void start()
    {
        for (unsigned i = 0; i < m_nets.size(); ++i) {
            const auto& difference = irt::get_dyn<irt::event_operator>(m_sim.models.get(m_nets[i].difference));
            m_ports.emplace(difference.y[0], i);
        }
    }

    model_id transfer_source(unsigned net) const { return m_nets.at(net).difference; }
    std::size_t transfer_count() const { return m_transfers.size(); }

    bool valid_checkpoint(std::size_t samples, double day) const
    {
        return m_net_stock.size() == samples * m_nets.size() &&
               m_boat_stock.size() == samples * m_boats.size() &&
               m_mass.size() == samples * 3 &&
               std::ranges::none_of(m_nets, [](const net_account& net) { return net.pending; }) &&
               std::ranges::all_of(m_transfers, [&](const transfer& entry) {
                   return entry.net < m_nets.size() && entry.day >= 0. && entry.day <= day &&
                          std::isfinite(entry.kg) && entry.kg >= 0.;
               });
    }

    void checkpoint(auto& archive)
    {
        for (auto& net : m_nets)
            archive(net.last_operation_day, net.last_transfer_day, net.active, net.pending);
        archive(m_transfers, m_net_stock, m_boat_stock, m_mass, transfer_steps, m_roundoff);
    }

    void operation(unsigned net, unsigned port, double day)
    {
        auto& state = m_nets[net];
        if (state.last_operation_day == day)
            throw std::invalid_argument("Simultaneous operations on the same net");
        state.last_operation_day = day;
        state.active = port != 2;
        state.pending = port != 0;
    }

    void step()
    {
        bool transfer_step = false;
        for (const auto type : {irt::dynamics_type::event_tag, irt::dynamics_type::state_observer,
                                irt::dynamics_type::campaign_aggregate, irt::dynamics_type::event_operator,
                                irt::dynamics_type::value_memory, irt::dynamics_type::counter}) {
            const auto models = m_sim.transitions.models(type);
            transfer_step |= std::ranges::any_of(models, [&](auto id) { return m_models.contains(id); });
        }
        transfer_steps += transfer_step;
        for (std::size_t i = 0; i < m_sim.active_output_ports.size(); ++i) {
            const auto found = m_ports.find(m_sim.active_output_ports[i]);
            if (found == m_ports.end()) continue;
            const auto day = m_sim.current_time();
            auto& net = m_nets[found->second];
            const auto kg = m_sim.active_output_messages[i][0];
            if (!net.pending || day != net.last_operation_day)
                throw run_error("OBSERVATION_ERROR", "Unexpected native catch transfer");
            if (!std::isfinite(kg) || kg < 0.)
                throw run_error("NUMERICAL_DOMAIN", "Negative or non-finite native catch transfer");
            net.pending = false;
            net.last_transfer_day = day;
            m_transfers.push_back({ day, found->second, kg });
        }
    }

    void sample(double date, const std::vector<long double>& cumulative, double free,
                double caught, double initial, double production = 0.)
    {
        double retained = 0., recovered = 0., debited = 0.;
        for (unsigned i = 0; i < m_nets.size(); ++i) {
            const auto& net = m_nets[i];
            if (net.pending)
                throw run_error("OBSERVATION_ERROR", "Incomplete native catch transfer");
            const double total = static_cast<double>(cumulative[i]);
            const double posted = balance(net.debits);
            const double inventory = total - posted;
            const double roundoff = 8 * std::numeric_limits<double>::epsilon() * std::max(total, posted);
            const bool emptied = !net.active || net.last_transfer_day == date;
            if (inventory < -roundoff || (emptied && inventory > roundoff))
                throw run_error("OBSERVATION_ERROR", "Native net inventory disagrees with its catch ledger");
            // At a full transfer, a difference within a few ulps comes from
            // the closed QSS read and the telescoping sum of binary64 debits.
            const double stock = emptied ? 0. : std::max(0., inventory);
            m_roundoff = std::max(m_roundoff, std::abs(stock - inventory));
            m_net_stock.push_back(stock);
            retained += stock;
            debited += posted;
        }
        for (const auto id : m_boats) {
            const auto amount = balance(id);
            m_boat_stock.push_back(amount);
            recovered += amount;
        }
        const auto residual = free + retained + recovered - production - initial;
        const auto tolerance = 1e-9 + 1e-11 * initial;
        if (std::abs(residual) > tolerance || std::abs(caught - retained - recovered) > tolerance ||
            std::abs(debited - recovered) > tolerance)
            throw run_error("OBSERVATION_ERROR", "Native catch transfer does not balance");
        m_mass.insert(m_mass.end(), { retained, recovered, residual });
    }

    template<class Writer>
    void write_frame(Writer& writer, double day) const
    {
        const auto tail = [&](const char* key, const std::vector<double>& rows, std::size_t width) {
            writer.Key(key); writer.StartArray();
            for (const auto value : std::span(rows).last(width)) writer.Double(value);
            writer.EndArray();
        };
        tail("netStockKg", m_net_stock, m_nets.size());
        tail("boatStockKg", m_boat_stock, m_boats.size());
        tail("recovery", m_mass, 3);
        writer.Key("immersedNets");
        writer.StartArray();
        for (unsigned i = 0; i < m_nets.size(); ++i)
            if (m_nets[i].active) writer.Uint(i);
        writer.EndArray();
        writer.Key("transfersAtDate");
        writer.StartArray();
        auto first = m_transfers.size();
        while (first && m_transfers[first - 1].day == day) --first;
        for (const auto& row : std::span(m_transfers).subspan(first)) {
            writer.StartArray(); writer.Uint(row.net); writer.Double(row.kg); writer.EndArray();
        }
        writer.EndArray();
    }

    template<class Writer>
    void write_transfers(Writer& writer, std::size_t& offset) const
    {
        writer.StartArray();
        for (const auto& row : std::span(m_transfers).subspan(offset)) {
            writer.StartArray(); writer.Double(row.day); writer.Uint(row.net); writer.Double(row.kg); writer.EndArray();
        }
        writer.EndArray();
        offset = m_transfers.size();
    }

    template<class Writer>
    void write(Writer& writer) const
    {
        writer.Key("recovery"); writer.StartObject();
        writer.Key("modelCount"); writer.Uint(models);
        writer.Key("connectionCount"); writer.Uint(connections);
        writer.Key("protocolSteps"); writer.Uint64(transfer_steps);
        writer.Key("maximumInventoryRoundoffKg"); writer.Double(m_roundoff);
        const auto values = [&](const char* key, const std::vector<double>& rows) {
            writer.Key(key); writer.StartArray();
            for (const auto value : rows) writer.Double(value);
            writer.EndArray();
        };
        values("netStock", m_net_stock);
        values("boatStock", m_boat_stock);
        values("mass", m_mass);
        auto transfers = m_transfers;
        std::ranges::sort(transfers, {}, [](const transfer& row) { return std::pair{row.day, row.net}; });
        writer.Key("transfers"); writer.StartArray();
        for (const auto& row : transfers) {
            writer.StartArray();
            writer.Double(row.day); writer.Uint(row.net); writer.Double(row.kg);
            writer.EndArray();
        }
        writer.EndArray(); writer.EndObject();
    }

    unsigned models = 0, connections = 0;

private:
    struct net_account {
        model_id difference, debits;
        double last_operation_day = -1., last_transfer_day = -1.;
        bool active = false, pending = false;
    };
    struct transfer {
        double day;
        unsigned net;
        double kg;
        void checkpoint(auto& archive) { archive(day, net, kg); }
    };

    template<class Dynamics>
    model_id alloc()
    {
        ++models;
        const auto id = m_sim.get_id(m_sim.alloc<Dynamics>());
        m_models.emplace(id);
        return id;
    }

    void connect(model_id from, int output, model_id to, int input)
    {
        require_native(m_sim.connect(m_sim.models.get(from), output, m_sim.models.get(to), input),
                       "INITIALIZATION_ERROR", "Connect native catch transfer");
        ++connections;
    }

    void on_operation(model_id net, model_id target, int input)
    {
        connect(net, 1, target, input);
        connect(net, 2, target, input);
    }

    double balance(model_id id) const
    {
        return irt::get_dyn<irt::counter>(m_sim.models.get(id)).sum_values;
    }

    irt::simulation& m_sim;
    std::vector<net_account> m_nets;
    std::vector<model_id> m_boats;
    std::unordered_set<model_id> m_models;
    std::unordered_map<irt::output_port_id, unsigned> m_ports;
    std::vector<transfer> m_transfers;
    std::vector<double> m_net_stock, m_boat_stock, m_mass;
    std::uint64_t transfer_steps = 0;
    double m_roundoff = 0.;
};
}
