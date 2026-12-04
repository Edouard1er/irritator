#pragma once

#include "graph-observations.hpp"

#include <map>
#include <set>
#include <tuple>

namespace guiers_economy {
using irt::model_id;
using graph_native::require_native;
using graph_native::run_error;
inline constexpr auto absent = irt::undefined<model_id>();
inline constexpr unsigned unconditional = std::numeric_limits<unsigned>::max();

enum class kind { departure, navigation, recovery, landing, sale, receipt };
inline constexpr const char* kinds[] = { "departure", "navigation", "recovery", "landing", "sale", "receipt" };

struct tariff {
    double initial, price, fraction, fuel_price, rate, trip_cost;
    bool hourly;
};

struct operation {
    kind type;
    double day;
    unsigned boat, trip, stage, net;
    model_id source;
    double distance = 0., hours = 0.;
    unsigned order = 0;
    unsigned opportunity = unconditional;
};

struct settings {
    std::vector<tariff> boats;
    std::vector<double> reads;
    bool detailed = true;
};

class accounts {
    using state = std::array<double, 8>; // P, U, L, V, Rec, Enc, Dep, S
    struct chain {
        model_id window = absent, previous_cash = absent;
    };
    struct boat {
        model_id recovered, aboard, ashore, sold, revenue, received, spent, cash;
        double initial = 0.;
        state previous{};
    };
    enum class resolution { pending, realized, zero, cancelled };
    struct posting {
        operation op;
        model_id done, quantity, amount;
        resolution status = resolution::pending;
    };
    struct transaction {
        unsigned posting;
        double quantity, amount;
        state before, after;
    };
    struct reading { double day; unsigned boat; state value; };

public:
    accounts(irt::simulation& sim, const settings& configuration, std::vector<operation> operations,
             const std::vector<model_id>& openings = {})
        : m_sim(sim), m_detailed(configuration.detailed)
    {
        m_sink = make<irt::counter>();
        for (const auto& price : configuration.boats) {
            m_boats.push_back({make<irt::counter>(), memory(0.), make<irt::counter>(),
                               make<irt::counter>(), make<irt::counter>(), make<irt::counter>(),
                               make<irt::counter>(), memory(price.initial)});
            m_boats.back().initial = m_boats.back().previous[7] = price.initial;
        }

        std::map<unsigned, model_id> transfer_tags;
        std::set<std::pair<unsigned, double>> net_dates;
        std::map<unsigned, unsigned> net_counts;
        for (const auto& op : operations)
            if (op.type == kind::recovery) ++net_counts[op.net];
        std::ranges::sort(operations, [](const operation& a, const operation& b) {
            const auto first = std::tie(a.day, a.boat, a.type);
            const auto second = std::tie(b.day, b.boat, b.type);
            if (first != second) return first < second;
            if (a.type == kind::recovery)
                return a.order < b.order || (a.order == b.order && a.trip < b.trip);
            // 9A.1 orders equivalent navigation sources by their exported ID.
            return std::to_string(irt::ordinal(a.source)) < std::to_string(irt::ordinal(b.source));
        });
        std::vector<chain> unconditional_chains(m_boats.size());
        std::vector<chain> conditional_chains;
        for (const auto opening : openings) conditional_chains.push_back({absent, opening});
        std::map<std::tuple<double, unsigned, unsigned>, model_id> dates;
        for (unsigned id = 0; id < operations.size(); ++id) {
            const auto& op = operations[id];
            auto& account = m_boats.at(op.boat);
            const auto& price = configuration.boats[op.boat];
            auto& path = op.opportunity == unconditional ? unconditional_chains[op.boat] :
                conditional_chains.at(op.opportunity);
            auto& previous = dates.try_emplace({op.day, op.boat, op.opportunity}, absent).first->second;

            if (op.type == kind::recovery) {
                if (!net_dates.emplace(op.net, op.day).second)
                    throw std::invalid_argument("Two economic transfers on one net at the same date");
                auto [tag, inserted] = transfer_tags.try_emplace(op.net, absent);
                if (inserted) {
                    tag->second = make<irt::event_tag>();
                    link(op.source, tag->second, 0);
                }
                // Switch the tag at the known date. Its input remains the
                // actual physical transfer, including a valid zero quantity.
                const double key = id + 1.;
                link(pulse(key, op.day), tag->second, 1);
                const auto permission = make<irt::event_tag>();
                m_sim.parameters[permission].reals[0] = key;
                link(previous == absent ? pulse(1., op.day) : previous, permission, 0);
                const auto quantity = numeric(0, 3);
                m_sim.parameters[quantity].integers[3] = net_counts.at(op.net);
                m_sim.parameters[quantity].reals[3] = 1.; // result key 0
                link(tag->second, quantity, 0);
                link(permission, quantity, 1);
                const auto total = numeric(1, path.window == absent ? 1 : 3);
                link(quantity, total, 0);
                if (path.window != absent) link(path.window, total, 1);
                link(forward(quantity), account.recovered, 0);
                link(total, account.aboard, 0);
                path.window = total;
                previous = record(op, total, quantity, path.previous_cash);
                continue;
            }

            const auto executed = numeric(0, previous == absent ? 1 : 3);
            link(op.source, executed, 0);
            if (previous != absent) link(previous, executed, 1);
            if (op.type == kind::landing) {
                const auto lot = numeric(0, path.window == absent ? 2 : 3);
                link(executed, lot, 1);
                if (path.window != absent) link(path.window, lot, 0);
                path.window = absent;
                link(forward(lot), account.ashore, 0);
                const auto clear = constant_on(lot, 0.);
                link(clear, account.aboard, 0);
                previous = record(op, clear, lot, path.previous_cash);
                if (price.fraction == 0.) continue;

                const auto sold = numeric(3, 3);
                link(lot, sold, 0);
                link(constant_on(clear, price.fraction), sold, 1);
                const auto debit = multiply(sold, -1.);
                const auto revenue = multiply(sold, price.price);
                link(debit, account.ashore, 0);
                link(forward(sold), account.sold, 0);
                link(revenue, account.revenue, 0);
                auto sale = op;
                sale.type = kind::sale;
                record(sale, revenue, sold, path.previous_cash, revenue);

                auto receipt = op;
                receipt.type = kind::receipt;
                previous = settle(receipt, account, path, forward(revenue), sold, true);
            } else if (op.type == kind::departure) {
                previous = settle(op, account, path, constant_on(executed, price.trip_cost), absent, false);
            } else {
                const auto travelled = constant_on(executed, price.hourly ? op.hours : op.distance);
                const auto litres = multiply(travelled, price.rate);
                previous = settle(op, account, path, multiply(litres, price.fuel_price), litres, false);
            }
        }
        for (const auto& path : conditional_chains)
            if (path.window != absent)
                throw std::invalid_argument("Conditional opportunity has an open inventory dependency");

        // A native observer reads after the last operation of each account.
        m_requested_days.insert(configuration.reads.begin(), configuration.reads.end());
        for (const auto day : configuration.reads)
            for (unsigned b = 0; b < m_boats.size(); ++b)
                dates.try_emplace({day, b, unconditional}, absent);
        for (const auto& [key, last] : dates) {
            const auto [day, boat, opportunity] = key;
            link(last == absent ? pulse(1., day) : last, m_boats[boat].cash, 1);
            if (opportunity == unconditional) m_expected_reads.emplace(day, boat);
            else {
                m_opportunity_reads[opportunity].emplace_back(day, boat);
                // A missing source cannot make its deadline disappear from DEVS time.
                link(pulse(0., day), m_sink, 0);
            }
        }
    }

    model_id completion(unsigned opportunity)
    {
        const auto [last, cash] = m_completion.at(opportunity);
        if (last == cash) return cash;
        const auto result = numeric(0, 3);
        link(cash, result, 0);
        link(last, result, 1);
        return result;
    }

    std::vector<model_id> cycle_recoveries(unsigned opportunity) const
    {
        std::vector<model_id> quantities;
        for (const auto index : m_opportunity_posts.at(opportunity)) {
            const auto& post = m_posts[index];
            if (post.op.type == kind::recovery) quantities.push_back(post.quantity);
        }
        return quantities;
    }

    void verdict(unsigned opportunity, bool allowed)
    {
        if (!m_verdicts.emplace(opportunity, allowed).second)
            throw run_error("ECONOMIC_PROTOCOL", "Duplicate opportunity verdict");
        if (allowed) {
            for (const auto& date : m_opportunity_reads.at(opportunity))
                if (!m_expected_reads.insert(date).second)
                    throw run_error("ECONOMIC_PROTOCOL", "Two selected operations overlap on an account date");
            return;
        }
        for (const auto index : m_opportunity_posts.at(opportunity)) {
            auto& post = m_posts[index];
            if (post.status != resolution::pending)
                throw run_error("ECONOMIC_PROTOCOL", "Cancellation after economic publication");
            post.status = resolution::cancelled;
            resolve_pending(post.op.day);
        }
    }

    void start()
    {
        for (unsigned i = 0; i < m_posts.size(); ++i) {
            const auto& post = m_posts[i];
            m_outputs.emplace(irt::get_dyn<irt::event_operator>(m_sim.models.get(post.done)).y[0], i);
            ++m_pending[post.op.day];
        }
        for (unsigned i = 0; i < m_boats.size(); ++i)
            m_read_ports.emplace(irt::get_dyn<irt::value_memory>(m_sim.models.get(m_boats[i].cash)).y[0], i);
        for (const auto id : m_models)
            irt::dispatch(m_sim.models.get(id), [&](const auto& dyn) {
                if constexpr (requires { dyn.y; })
                    for (const auto port : dyn.y)
                        if (irt::is_defined(port)) m_economic_ports.emplace(port);
            });
    }

    void reserve_runtime(unsigned physical_event_models)
    {
        if (!m_sim.event_states.data.reserve(m_event_models + physical_event_models))
            throw run_error("MEMORY_LIMIT", "Reserve native economic event states");
    }

    void step()
    {
        const auto day = m_sim.current_time();
        for (const auto type : m_sim.transitions.types())
            for (const auto id : m_sim.transitions.models(type))
                transitions += m_models.contains(id);
        for (std::size_t i = 0; i < m_sim.active_output_ports.size(); ++i) {
            const auto port = m_sim.active_output_ports[i];
            messages += m_economic_ports.contains(port);
            if (const auto found = m_outputs.find(port); found != m_outputs.end())
                observe_post(found->second, day);
            if (const auto found = m_read_ports.find(port); found != m_read_ports.end()) {
                const auto b = found->second;
                if (m_expected_reads.erase({day, b}) != 1)
                    throw run_error("ECONOMIC_PROTOCOL", "Unexpected native account reading");
                const auto value = read(m_boats[b]);
                if (m_sim.active_output_messages[i][0] != value[7])
                    throw run_error("ECONOMIC_PROTOCOL", "Cash output differs from native memory");
                check(value, m_boats[b].initial);
                close_money(value);
                ++m_closed_dates;
                if (value[7] < 0.) m_first_negative.try_emplace(b, day, b, value);
                if (m_detailed || m_requested_days.contains(day)) m_reads.push_back({day, b, value});
            }
        }
    }

    void close(double day) const
    {
        const auto next = m_expected_reads.begin();
        if ((!m_pending.empty() && m_pending.begin()->first <= day) ||
            (next != m_expected_reads.end() && next->first <= day))
            throw run_error("ECONOMIC_PROTOCOL", "Date closed with missing economic operations at day " + std::to_string(day));
    }

    void finish(double horizon = std::numeric_limits<double>::infinity()) const
    {
        close(horizon);
        if (std::ranges::any_of(m_models, [&](auto id) {
                const auto next = m_sim.models.get(id).tn;
                return std::isfinite(next) && next <= horizon;
            }))
            throw run_error("ECONOMIC_PROTOCOL", "Economic composition did not passivate");
    }

    template<class Writer>
    void write(Writer& writer) const;

    unsigned connections = 0;
    std::uint64_t transitions = 0, messages = 0;

private:
    template<class Dynamics>
    model_id make()
    {
        const auto id = m_sim.get_id(m_sim.alloc<Dynamics>());
        m_models.emplace(id);
        if constexpr (requires { Dynamics::kind; }) ++m_event_models;
        return id;
    }

    void link(model_id from, model_id to, int input)
    {
        require_native(m_sim.connect(m_sim.models.get(from), 0, m_sim.models.get(to), input),
                       "INITIALIZATION_ERROR", "Connect native economic models");
        ++connections;
    }

    model_id pulse(double value, double date)
    {
        const auto id = make<irt::constant>();
        m_sim.parameters[id].set_constant(value, date);
        return id;
    }

    model_id memory(double initial)
    {
        const auto id = make<irt::value_memory>();
        m_sim.parameters[id].reals[0] = initial;
        link(id, m_sink, 0);
        return id;
    }

    model_id numeric(int code, int mask, double a = 0., double b = 0.)
    {
        const auto id = make<irt::event_operator>();
        auto& parameters = m_sim.parameters[id];
        parameters.integers[0] = code;
        parameters.integers[1] = mask;
        parameters.reals[0] = a;
        parameters.reals[1] = b;
        return id;
    }

    model_id constant_on(model_id source, double value)
    {
        const auto id = numeric(0, 2, value);
        link(source, id, 1);
        return id;
    }

    model_id multiply(model_id source, double factor)
    {
        const auto id = numeric(3, 1, 0., factor);
        link(source, id, 0);
        return id;
    }

    model_id forward(model_id source)
    {
        const auto id = numeric(0, 1);
        link(source, id, 0);
        return id;
    }

    model_id record(operation op, model_id done, model_id quantity, model_id cash, model_id amount = absent)
    {
        link(done, m_sink, 0);
        if (op.opportunity != unconditional) {
            m_opportunity_posts[op.opportunity].push_back(static_cast<unsigned>(m_posts.size()));
            m_completion[op.opportunity] = {done, cash};
        }
        m_posts.push_back({op, done, quantity, amount});
        return done;
    }

    model_id settle(operation op, boat& account, chain& path, model_id amount, model_id quantity, bool incoming)
    {
        link(forward(amount), incoming ? account.received : account.spent, 0);
        const auto cash = numeric(incoming ? 1 : 2, path.previous_cash == absent ? 2 : 3, account.initial);
        link(amount, cash, 1);
        if (path.previous_cash != absent) link(path.previous_cash, cash, 0);
        link(cash, account.cash, 0);
        path.previous_cash = cash;
        return record(op, cash, quantity, cash, amount);
    }

    double counted(model_id id) const { return irt::get_dyn<irt::counter>(m_sim.models.get(id)).sum_values; }
    double stored(model_id id) const { return irt::get_dyn<irt::value_memory>(m_sim.models.get(id)).value; }
    double result(model_id id) const { return irt::get_dyn<irt::event_operator>(m_sim.models.get(id)).value; }

    state read(const boat& b) const
    {
        return { counted(b.recovered), stored(b.aboard), counted(b.ashore), counted(b.sold),
                 counted(b.revenue), counted(b.received), counted(b.spent), stored(b.cash) };
    }

    static void check(const state& s, double initial)
    {
        const double expected_cash = initial + s[5] - s[6];
        if (!std::ranges::all_of(s, [](double value) { return std::isfinite(value); }) ||
            std::ranges::any_of(s.begin(), s.end() - 1, [](double value) { return value < 0.; }) ||
            std::abs(s[0] - (s[1] + s[2] + s[3])) > std::max(1e-9, 1e-12 * s[0]) ||
            std::abs(s[7] - expected_cash) > std::max(1e-7, 1e-12 * std::abs(expected_cash)))
            throw run_error("ECONOMIC_BALANCE", "Native inventory or cash does not balance");
    }

    static void close_money(const state& s)
    {
        if (std::abs(s[4] - s[5]) > std::max(1e-7, 1e-12 * s[4]))
            throw run_error("ECONOMIC_BALANCE", "Sales and receipts differ at date closure");
    }

    void observe_post(unsigned i, double day)
    {
        auto& post = m_posts[i];
        if (post.status != resolution::pending || post.op.day != day ||
            (post.op.opportunity != unconditional &&
             (!m_verdicts.contains(post.op.opportunity) || !m_verdicts.at(post.op.opportunity))))
            throw run_error("ECONOMIC_PROTOCOL", "Duplicate or mistimed native posting");
        resolve_pending(day);
        auto& account = m_boats[post.op.boat];
        const auto value = read(account);
        const auto quantity = post.quantity == absent ? 1. : result(post.quantity);
        const auto amount = post.amount == absent ? 0. : result(post.amount);
        post.status = quantity == 0. ? resolution::zero : resolution::realized;
        check(value, account.initial);
        // Empty lots acknowledge the protocol without booking a transaction.
        if (quantity != 0. || post.op.type < kind::landing) {
            ++transaction_count;
            if (m_detailed) m_transactions.push_back({i, quantity, amount, account.previous, value});
        }
        account.previous = value;
    }

    void resolve_pending(double day)
    {
        const auto remaining = m_pending.find(day);
        if (remaining == m_pending.end())
            throw run_error("ECONOMIC_PROTOCOL", "Unexpected posting resolution");
        if (--remaining->second == 0) m_pending.erase(remaining);
    }

    static std::string posting_id(const operation& op)
    {
        return std::string(kinds[static_cast<unsigned>(op.type)]) + ":" +
            std::to_string(op.boat) + ":" + std::to_string(op.trip) + ":" + std::to_string(op.stage);
    }

    template<class Writer>
    static void write_state(Writer& writer, const state& value)
    {
        writer.StartArray();
        for (const auto number : value) writer.Double(number);
        writer.EndArray();
    }

    irt::simulation& m_sim;
    bool m_detailed;
    model_id m_sink;
    std::set<model_id> m_models;
    std::set<irt::output_port_id> m_economic_ports;
    std::vector<boat> m_boats;
    std::vector<posting> m_posts;
    std::map<irt::output_port_id, unsigned> m_outputs, m_read_ports;
    std::set<std::pair<double, unsigned>> m_expected_reads;
    std::map<double, unsigned> m_pending;
    std::map<unsigned, std::vector<unsigned>> m_opportunity_posts;
    std::map<unsigned, std::vector<std::pair<double, unsigned>>> m_opportunity_reads;
    std::map<unsigned, std::pair<model_id, model_id>> m_completion;
    std::map<unsigned, bool> m_verdicts;
    std::vector<transaction> m_transactions;
    std::vector<reading> m_reads;
    std::set<double> m_requested_days;
    std::map<unsigned, reading> m_first_negative;
    unsigned m_closed_dates = 0;
    unsigned transaction_count = 0;
    unsigned m_event_models = 0;
};

template<class Writer>
void accounts::write(Writer& writer) const
{
    writer.Key("nativeEconomy"); writer.StartObject();
    writer.Key("schemaVersion"); writer.Uint(1);
    writer.Key("provenance"); writer.String(m_opportunity_posts.empty() ?
        "native-devs-static-9a-n-v1" : "native-devs-conditional-9b.1-v1");
    writer.Key("detailed"); writer.Bool(m_detailed);
    writer.Key("models"); writer.Uint(static_cast<unsigned>(m_models.size()));
    writer.Key("connections"); writer.Uint(connections);
    writer.Key("transitions"); writer.Uint64(transitions);
    writer.Key("messages"); writer.Uint64(messages);
    writer.Key("transactionCount"); writer.Uint(transaction_count);
    writer.Key("closedAccountDates"); writer.Uint(m_closed_dates);
    writer.Key("columns"); writer.StartArray();
    for (const auto* key : {"recoveredKg", "aboardKg", "ashoreKg", "soldKg",
                            "revenue", "receipts", "expenses", "cash"}) writer.String(key);
    writer.EndArray();
    if (!m_opportunity_posts.empty()) {
        writer.Key("conditionalOperations"); writer.StartArray();
        const char* statuses[] = {"pending", "realized", "realized-zero", "cancelled"};
        for (const auto& post : m_posts) {
            if (post.op.opportunity == unconditional) continue;
            writer.StartObject();
            writer.Key("id"); writer.String(posting_id(post.op).c_str());
            writer.Key("opportunity"); writer.Uint(post.op.opportunity);
            writer.Key("day"); writer.Double(post.op.day);
            writer.Key("status"); writer.String(statuses[static_cast<unsigned>(post.status)]);
            writer.EndObject();
        }
        writer.EndArray();
    }
    writer.Key("accounts"); writer.StartArray();
    for (const auto& account : m_boats) write_state(writer, read(account));
    writer.EndArray();
    writer.Key("observations"); writer.StartArray();
    auto readings = m_reads;
    std::ranges::sort(readings, {}, [](const reading& row) { return std::pair{row.day, row.boat}; });
    for (const auto& row : readings) {
        writer.StartArray(); writer.Double(row.day); writer.Uint(row.boat);
        write_state(writer, row.value); writer.EndArray();
    }
    writer.EndArray();
    writer.Key("firstNegativeCash"); writer.StartArray();
    for (const auto& [b, row] : m_first_negative) {
        writer.StartArray(); writer.Double(row.day); writer.Uint(b);
        writer.Double(row.value[7]); writer.EndArray();
    }
    writer.EndArray();
    if (m_detailed) {
        writer.Key("transactions"); writer.StartArray();
        auto transactions = m_transactions;
        std::ranges::sort(transactions, {}, &transaction::posting);
        for (const auto& tx : transactions) {
            const auto& op = m_posts[tx.posting].op;
            writer.StartObject();
            writer.Key("kind"); writer.String(kinds[static_cast<unsigned>(op.type)]);
            writer.Key("id"); writer.String(posting_id(op).c_str());
            writer.Key("day"); writer.Double(op.day);
            writer.Key("boat"); writer.Uint(op.boat);
            writer.Key("trip"); writer.Uint(op.trip);
            writer.Key("stage"); writer.Uint(op.stage);
            writer.Key("net"); writer.Uint(op.net);
            writer.Key("source"); writer.String(std::to_string(irt::ordinal(op.source)).c_str());
            writer.Key("quantity"); writer.Double(tx.quantity);
            if (op.type != kind::recovery && op.type != kind::landing) {
                writer.Key("amount"); writer.Double(tx.amount);
            }
            if (op.type == kind::navigation) {
                writer.Key("distanceKm"); writer.Double(op.distance);
                writer.Key("hours"); writer.Double(op.hours);
            }
            writer.Key("before"); write_state(writer, tx.before);
            writer.Key("after"); write_state(writer, tx.after);
            writer.EndObject();
        }
        writer.EndArray();
    }
    writer.EndObject();
}
}
