#pragma once

#include "guiers-departure.hpp"

namespace guiers_anticipation {
using guiers_departure::model_id;
using guiers_departure::require_native;
using guiers_departure::run_error;
using clock = std::chrono::steady_clock;
using resource_type = irt::embedded_simulation;
using outcome = resource_type::scenario_outcome;
inline constexpr unsigned factors = 3;
inline constexpr const char* actions[] = {"stay", "A", "B"};
inline constexpr const char* mixed_programs[] = {
    "stay-stay", "stay-A", "stay-B", "A-stay", "A-A", "A-B", "B-stay", "B-A", "B-B"};
inline constexpr std::array repeated_order{1U, 2U, 0U};
inline constexpr std::array mixed_order{4U, 5U, 3U, 7U, 8U, 6U, 1U, 2U, 0U};

enum class representation { constant_capture, depletion, redistribution };
inline constexpr const char* representation_names[] = {"M0", "M1", "M2"};
inline constexpr auto capacity_assumption = "comparable-effective-capacity";
struct redistribution { double gamma; std::string provenance; };
struct fraction { double eta = 0.; std::string provenance; };

inline double exchange_stocks(double& first, double& second, double gamma)
{
    const auto transfer = gamma * (second - first);
    first += transfer;
    second -= transfer;
    return transfer;
}

inline double deplete_stock(double& stock, double eta)
{
    const auto capture = eta * stock;
    stock -= capture;
    return capture;
}
struct terms {
    double day = 0., return_day = 0., minimum = 0., fuel = 0., other = 0.;
    double price = 0., sold_fraction = 0.;
    bool permitted = true, available = true;
};
struct plan {
    unsigned requested_horizon = 1, horizon = 1, budget = 64;
    representation model = representation::depletion;
    bool mixed = false, experimental = false;
    bool persistent = false;
    double assimilation_alpha = 0.;
    std::vector<unsigned> order;
    std::array<fraction, 2> fractions;
    std::optional<redistribution> exchange;
    std::array<std::array<terms, 2>, 3> schedules;

    bool depletion() const { return model != representation::constant_capture; }
    bool redistributes() const { return exchange && horizon == 2; }
    bool mixed_cycles() const { return mixed && horizon == 2; }
    unsigned observations() const { return (depletion() ? 3 : 1) * horizon + (redistributes() ? 3 : 0); }
    const char* model_name() const
    {
        return representation_names[static_cast<unsigned>(model)];
    }
    unsigned campaign_budget() const { return static_cast<unsigned>(order.size()) * budget; }
    unsigned action(unsigned program, unsigned i) const
    {
        return mixed_cycles() ? (i == 0 ? program / 3 : program % 3) : program;
    }
    const char* name(unsigned program) const
    {
        return mixed_cycles() ? mixed_programs[program] : actions[program];
    }
};
struct exchange_observation {
    double to_a = 0.;
    std::array<double, 2> stock{};
};
struct cycle {
    double kg = 0., spent = 0., revenue = 0., cash = 0.;
    std::array<double, 2> stock{};
    std::optional<exchange_observation> exchange;
    bool affordable = true;
};
struct result {
    outcome status = outcome::unavailable;
    unsigned calls = 0, scenario = 0;
    std::array<cycle, 2> cycles;
    bool admissible = false;
    double kg = 0., spent = 0., gain = 0., cash = 0., score = 0.;
};

inline void protocol(bool valid, const char* message)
{
    if (!valid) throw run_error("ANTICIPATION_PROTOCOL", message);
}

class experiment {
    const plan& m_plan;
    irt::embedded_simulation_id m_resource{};
    std::optional<std::array<double, 2>> m_stock;
    std::array<double, 2> m_estimates{};
    std::array<result, mixed_order.size()> m_results;
    std::optional<unsigned> m_selected;
    const char* m_fallback = nullptr;

    static void build_child(resource_type& resource, const plan& plan)
    {
        auto& child = resource.sim;
        protocol(child.grow_models_to(40) && child.grow_connections_to(72) &&
                 resource.factors.reserve(factors) && resource.selections.reserve(plan.observations()),
                 "Allocate prospective prototype");
        child.limits.set_bound(0., std::nextafter(double(plan.horizon), std::numeric_limits<double>::infinity()));
        const auto make = [&](irt::dynamics_type type) {
            const auto id = child.get_id(child.alloc(type));
            child.parameters[id].init_from(type);
            return id;
        };
        const auto link = [&](model_id from, model_id to, int port) {
            require_native(child.connect(child.models.get(from), 0, child.models.get(to), port),
                           "INITIALIZATION_ERROR", "Connect prospective prototype");
        };
        const auto numeric = [&](int operation, int mask, double rhs = 0., double tolerance = 0.) {
            const auto id = make(irt::dynamics_type::event_operator);
            auto& p = child.parameters[id];
            p.integers[0] = operation;
            p.integers[1] = mask;
            p.reals[1] = rhs;
            p.reals[2] = tolerance;
            return id;
        };
        const auto factor = [&](model_id model, irt::factor_type type) {
            const auto id = resource.factors.alloc_id();
            resource.factors.get<model_id>(id) = model;
            resource.factors.get<irt::factor_type>(id) = type;
            return id;
        };
        const auto observe = [&](model_id model) {
            const auto id = resource.selections.alloc_id();
            resource.selections.get<model_id>(id) = model;
            resource.selections.get<irt::criteria_type>(id) = irt::criteria_type::max_last;
            if (irt::get_index(id) == 0) resource.objective.simple_params.primary = id;
        };
        const auto action = make(irt::dynamics_type::constant);
        child.parameters[action].set_constant(0., 0.);
        const auto action_factor = factor(action, irt::factor_type::fixed);
        auto& actions = resource.factors.get<irt::fixed_factor>(action_factor).values;
        protocol(actions.reserve(plan.order.size()), "Allocate candidate domain");
        for (const auto code : plan.order) actions.push_back(code);

        const auto matches = [&](double code, double tolerance = 0.) {
            const auto selected = numeric(9, 1, code, tolerance);
            link(action, selected, 0);
            return selected;
        };
        const auto rate_for = [&](unsigned zone, unsigned i) {
            const auto code = zone + 1;
            model_id selected;
            if (!plan.mixed_cycles()) {
                selected = matches(code);
            } else if (i == 0) {
                // The three codes for one first action are consecutive.
                selected = matches(3 * code + 1, 1.);
            } else {
                // The second action is shared by three different first actions.
                const auto first_pair = numeric(14, 3);
                link(matches(code), first_pair, 0);
                link(matches(code + 3), first_pair, 1);
                selected = numeric(14, 3);
                link(first_pair, selected, 0);
                link(matches(code + 6), selected, 1);
            }
            if (!plan.depletion()) return selected;
            const auto rate = numeric(3, 1, plan.fractions[zone].eta);
            link(selected, rate, 0);
            return rate;
        };
        std::array<model_id, 2> quantity, rate;
        for (unsigned zone = 0; zone < quantity.size(); ++zone) {
            quantity[zone] = make(irt::dynamics_type::value_memory);
            const auto id = factor(quantity[zone], irt::factor_type::single);
            resource.factors.get<irt::single_factor>(id).value = 0.;
            rate[zone] = rate_for(zone, 0);
        }
        for (unsigned i = 0; i < plan.horizon; ++i) {
            const auto tick = make(irt::dynamics_type::constant);
            child.parameters[tick].set_constant(1., i + 1.);
            const auto total = numeric(1, 3);
            observe(total);
            std::array<model_id, 2> after_catch;
            for (unsigned zone = 0; zone < quantity.size(); ++zone) {
                if (i && plan.mixed_cycles()) rate[zone] = rate_for(zone, i);
                const auto capture = numeric(3, 3);
                link(tick, quantity[zone], 1);
                link(quantity[zone], capture, 0);
                link(rate[zone], capture, 1);
                auto carry = quantity[zone];
                if (plan.depletion()) {
                    const auto balance = numeric(2, 3);
                    link(quantity[zone], balance, 0);
                    link(capture, balance, 1);
                    observe(balance);
                    carry = balance;
                }
                link(capture, total, zone);
                if (i + 1 < plan.horizon) {
                    quantity[zone] = make(irt::dynamics_type::value_memory);
                    after_catch[zone] = carry;
                    if (!plan.redistributes()) link(carry, quantity[zone], 0);
                }
            }
            if (plan.redistributes() && i + 1 < plan.horizon) {
                // Join both post-catch values in one operator before publishing
                // the single signed transfer used by both stock updates.
                const auto difference = numeric(2, 3);
                link(after_catch[1], difference, 0);
                link(after_catch[0], difference, 1);
                const auto transfer = numeric(3, 1, plan.exchange->gamma);
                link(difference, transfer, 0);
                observe(transfer);
                for (unsigned zone = 0; zone < quantity.size(); ++zone) {
                    const auto balance = numeric(zone == 0 ? 1 : 2, 3);
                    link(after_catch[zone], balance, 0);
                    link(transfer, balance, 1);
                    observe(balance);
                    link(balance, quantity[zone], 0);
                }
            }
        }
        resource.execution.enabled = true;
        resource.execution.isolate = true;
        resource.execution.collect_only = true;
        resource.execution.max_child_run_calls = plan.budget;
        resource.execution.max_campaign_run_calls = plan.campaign_budget();
    }

public:
    enum class transport { historical, sealed };

    model_id init, run, wrapper;
    std::array<model_id, 2> inputs;
    unsigned completion_port = 0, request_step = 0, init_step = 0, run_step = 0, response_step = 0;
    unsigned child_models = 0;
    clock::duration construction{}, aggregation{}, selection{};

    experiment(irt::simulation& sim, const plan& plan, transport binding = transport::historical) : m_plan(plan)
    {
        const auto start = clock::now();
        protocol(sim.sims.can_alloc(1) || sim.sims.grow<2, 1>(1), "Allocate prospective resource");
        auto& resource = sim.sims.alloc();
        m_resource = sim.sims.get_id(resource);
        build_child(resource, plan);
        auto& dyn = sim.alloc<irt::simulation_wrapper>();
        wrapper = sim.get_id(dyn);
        child_models = static_cast<unsigned>(resource.sim.models.size());
        const unsigned base = factors + plan.observations();
        completion_port = 2 * base + 1;
        const bool sealed = binding == transport::sealed;
        protocol(dyn.x.resize(factors + 2 + sealed) && dyn.y.resize(2 * base + 7 + sealed), "Allocate wrapper ports");
        dyn.sim_id = m_resource;
        auto& params = sim.parameters[wrapper];
        params.integers[irt::simulation_wrapper_tag::id] = irt::ordinal(m_resource);
        params.integers[irt::simulation_wrapper_tag::run] = irt::ordinal(irt::simulation_wrapper::run_type::complete);
        params.reals[0] = 1.; // scenario results
        params.reals[3] = 1.; // execution status
        if (sealed) {
            params.reals[1] = (1u << 1) | (1u << 2); // both initial quantities are required
            params.reals[2] = 1.; // dynamic sealed plan
            construction = clock::now() - start;
            return;
        }
        const auto carrier = [&] {
            const auto id = sim.get_id(sim.alloc<irt::constant>());
            sim.parameters[id].set_constant(0., sim.limits.end());
            return id;
        };
        init = carrier();
        run = carrier();
        for (auto& input : inputs) input = carrier();
        construction = clock::now() - start;
    }

    bool request(irt::simulation& sim, const std::array<double, 2>& estimates, unsigned microstep,
                 const std::optional<std::array<double, 2>>& current_stock = std::nullopt)
    {
        request_step = microstep;
        m_estimates = estimates;
        auto inputs_values = estimates;
        if (m_plan.depletion()) {
            if (current_stock)
                inputs_values = *current_stock;
            else
                for (unsigned i = 0; i < estimates.size(); ++i)
                    inputs_values[i] /= m_plan.fractions[i].eta;
            if (!std::isfinite(inputs_values[0]) || !std::isfinite(inputs_values[1])) {
                m_fallback = "invalid-initial-stock";
                return false;
            }
            m_stock = inputs_values;
        }
        for (unsigned i = 0; i < inputs.size(); ++i)
            require_native(sim.send_value(inputs[i], inputs_values[i]), "EXECUTION_ERROR", "Send prospective input");
        require_native(sim.send_value(init, 0.), "EXECUTION_ERROR", "Initialize prospective campaign");
        return true;
    }

    unsigned complete(const irt::simulation& sim, const irt::message& completion,
                      double opening, bool gain_rule, unsigned microstep, unsigned campaign = 1,
                      const std::optional<std::array<double, 2>>& sealed_estimates = {})
    {
        const auto count = m_plan.order.size();
        protocol(init_step > request_step && run_step > init_step && microstep > run_step &&
                 !response_step && completion[1] == double(count) && completion[2] == campaign,
                 "Invalid prospective completion event");
        response_step = microstep;
        const auto started = clock::now();
        const auto& resource = sim.sims.get(m_resource);
        const auto& children = resource.embedded_sims;
        protocol(children.size() == count, "Incomplete prospective cohort");
        unsigned valid = 0, index = 0;
        for (const auto id : children) {
            const auto program = m_plan.order[index];
            const auto& child = children.get<irt::simulation>(id);
            const auto action_factor = *resource.factors.begin();
            protocol(child.parameters[resource.factors.get<model_id>(action_factor)].reals[0] == program,
                     "Prospective program identity differs");
            auto& result = m_results[program];
            const auto progress = children.get<resource_type::execution_result>(id);
            result.status = progress.outcome;
            result.calls = static_cast<unsigned>(progress.run_calls);
            result.scenario = index++;
            if (result.status != outcome::success) continue;
            ++valid;
            const auto& history = children.get<resource_type::simulation_observation>(id);
            auto sample = resource.selections.begin();
            const auto read = [&](unsigned time, bool signed_value = false) {
                const auto model = resource.selections.get<model_id>(*sample++);
                const auto* record = history.get(model);
                protocol(record && !record->values.empty(), "Missing prospective observation");
                if (m_plan.exchange || m_plan.persistent)
                    protocol(child.models.get(model).tl == double(time), "Incomplete prospective cycle");
                const auto value = record->compute_result(irt::criteria_type::max_last);
                protocol(std::isfinite(value) && (signed_value || value >= 0.), "Invalid prospective observation");
                return value;
            };
            result.cash = opening;
            result.admissible = true;
            for (unsigned i = 0; i < m_plan.horizon; ++i) {
                const auto action = m_plan.action(program, i);
                const auto& terms = m_plan.schedules[action][i];
                auto& cycle = result.cycles[i];
                cycle.kg = read(i + 1);
                if (m_plan.depletion()) cycle.stock = {read(i + 1), read(i + 1)};
                if (m_plan.redistributes() && i + 1 < m_plan.horizon)
                    cycle.exchange = exchange_observation{read(i + 1, true), {read(i + 1), read(i + 1)}};
                cycle.spent = terms.fuel + terms.other;
                cycle.revenue = (cycle.kg * terms.sold_fraction) * terms.price;
                cycle.affordable = !action || result.cash >= cycle.spent + terms.minimum;
                result.admissible &= cycle.affordable && terms.permitted && terms.available;
                cycle.cash = (result.cash - cycle.spent) + cycle.revenue;
                result.cash = cycle.cash;
                result.kg += cycle.kg;
                result.spent += cycle.spent;
                result.gain += cycle.revenue - cycle.spent;
            }
            result.score = gain_rule ? result.gain : result.kg;
            if (m_plan.experimental && m_plan.horizon == 1 && program) {
                // Use the shared first-cycle identity for exact ties, while retaining native observations.
                const auto kg = (sealed_estimates ? *sealed_estimates : m_estimates)[program - 1];
                const auto& terms = m_plan.schedules[program][0];
                result.score = gain_rule ? (kg * terms.sold_fraction) * terms.price - result.spent : kg;
            }
        }
        protocol(valid == completion[0], "Prospective status differs from native manifest");
        aggregation = clock::now() - started;
        const auto deciding = clock::now();
        unsigned selected = 0;
        if (valid != count) {
            m_fallback = "candidate-failed";
        } else {
            const auto score = [&](unsigned program) { return m_results[program].score; };
            const auto canonical = m_plan.mixed_cycles() ? std::span<const unsigned>(mixed_order) :
                                                          std::span<const unsigned>(repeated_order);
            for (const auto program : canonical)
                if (program && m_results[program].admissible &&
                    (score(program) > score(selected) || (!gain_rule && !selected && score(program) == score(0))))
                    selected = program;
            m_selected = selected;
        }
        selection = clock::now() - deciding;
        return m_plan.action(selected, 0);
    }

    const char* fallback() const { return m_fallback; }
    const auto& initial_stock() const { return m_stock; }
    const auto& results() const { return m_results; }
    const auto& selected_program() const { return m_selected; }
    const auto& resource(const irt::simulation& sim) const { return sim.sims.get(m_resource); }
};
}
