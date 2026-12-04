#pragma once

#include "guiers-departure.hpp"

namespace guiers_anticipation {
using guiers_departure::model_id;
using guiers_departure::require_native;
using guiers_departure::run_error;
using clock = std::chrono::steady_clock;
using resource_type = irt::embedded_simulation;
using outcome = resource_type::scenario_outcome;
inline constexpr unsigned programs = 3, fields = 3, factors = 3;
inline constexpr const char* actions[] = {"stay", "A", "B"};

struct fraction { double eta; std::string provenance; };
struct terms {
    double day = 0., return_day = 0., minimum = 0., fuel = 0., other = 0.;
    double price = 0., sold_fraction = 0.;
    bool permitted = true, available = true;
};
struct plan {
    unsigned requested_horizon = 1, horizon = 1, budget = 64;
    std::array<unsigned, programs> order{1, 2, 0};
    std::array<fraction, 2> fractions;
    std::array<std::array<terms, 2>, programs> schedules;
};
struct cycle {
    double kg = 0., spent = 0., revenue = 0., cash = 0.;
    std::array<double, 2> stock{};
    bool affordable = true;
};
struct result {
    outcome status = outcome::unavailable;
    unsigned calls = 0, scenario = 0;
    std::array<cycle, 2> cycles;
    bool admissible = false;
    double kg = 0., spent = 0., gain = 0., cash = 0.;
};

inline void protocol(bool valid, const char* message)
{
    if (!valid) throw run_error("ANTICIPATION_PROTOCOL", message);
}

class experiment {
    const plan& m_plan;
    irt::embedded_simulation_id m_resource{};
    std::optional<std::array<double, 2>> m_stock;
    std::array<result, programs> m_results;
    const char* m_fallback = nullptr;

    static void build_child(resource_type& resource, const plan& plan)
    {
        auto& child = resource.sim;
        protocol(child.grow_models_to(40) && child.grow_connections_to(72) &&
                 resource.factors.reserve(factors) && resource.selections.reserve(fields * plan.horizon),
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
        const auto numeric = [&](int operation, int mask, double rhs = 0.) {
            const auto id = make(irt::dynamics_type::event_operator);
            auto& p = child.parameters[id];
            p.integers[0] = operation;
            p.integers[1] = mask;
            p.reals[1] = rhs;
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
        protocol(actions.reserve(programs), "Allocate candidate domain");
        for (const auto code : plan.order) actions.push_back(code);

        std::array<model_id, 2> stock, rate;
        for (unsigned zone = 0; zone < stock.size(); ++zone) {
            stock[zone] = make(irt::dynamics_type::value_memory);
            const auto id = factor(stock[zone], irt::factor_type::single);
            resource.factors.get<irt::single_factor>(id).value = 0.;
            const auto selected = numeric(9, 1, zone + 1.);
            rate[zone] = numeric(3, 1, plan.fractions[zone].eta);
            link(action, selected, 0);
            link(selected, rate[zone], 0);
        }
        for (unsigned i = 0; i < plan.horizon; ++i) {
            const auto tick = make(irt::dynamics_type::constant);
            child.parameters[tick].set_constant(1., i + 1.);
            const auto total = numeric(1, 3);
            observe(total);
            for (unsigned zone = 0; zone < stock.size(); ++zone) {
                const auto capture = numeric(3, 3);
                const auto balance = numeric(2, 3);
                link(tick, stock[zone], 1);
                link(stock[zone], capture, 0);
                link(rate[zone], capture, 1);
                link(stock[zone], balance, 0);
                link(capture, balance, 1);
                link(capture, total, zone);
                observe(balance);
                if (i + 1 < plan.horizon) {
                    stock[zone] = make(irt::dynamics_type::value_memory);
                    link(balance, stock[zone], 0);
                }
            }
        }
        resource.execution.enabled = true;
        resource.execution.isolate = true;
        resource.execution.collect_only = true;
        resource.execution.max_child_run_calls = plan.budget;
        resource.execution.max_campaign_run_calls = programs * plan.budget;
    }

public:
    model_id init, run, wrapper;
    std::array<model_id, 2> inputs;
    unsigned completion_port = 0, request_step = 0, init_step = 0, run_step = 0, response_step = 0;
    clock::duration construction{}, aggregation{}, selection{};

    experiment(irt::simulation& sim, const plan& plan) : m_plan(plan)
    {
        const auto start = clock::now();
        protocol(sim.sims.can_alloc(1) || sim.sims.grow<2, 1>(1), "Allocate prospective resource");
        auto& resource = sim.sims.alloc();
        m_resource = sim.sims.get_id(resource);
        build_child(resource, plan);
        auto& dyn = sim.alloc<irt::simulation_wrapper>();
        wrapper = sim.get_id(dyn);
        const unsigned base = factors + fields * plan.horizon;
        completion_port = 2 * base + 1;
        protocol(dyn.x.resize(factors + 2) && dyn.y.resize(2 * base + 7), "Allocate wrapper ports");
        dyn.sim_id = m_resource;
        auto& params = sim.parameters[wrapper];
        params.integers[irt::simulation_wrapper_tag::id] = irt::ordinal(m_resource);
        params.integers[irt::simulation_wrapper_tag::run] = irt::ordinal(irt::simulation_wrapper::run_type::complete);
        params.reals[0] = 1.; // scenario results
        params.reals[3] = 1.; // execution status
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

    bool request(irt::simulation& sim, const std::array<double, 2>& estimates, unsigned microstep)
    {
        request_step = microstep;
        const std::array<double, 2> stock{estimates[0] / m_plan.fractions[0].eta,
                                         estimates[1] / m_plan.fractions[1].eta};
        if (!std::isfinite(stock[0]) || !std::isfinite(stock[1])) {
            m_fallback = "invalid-initial-stock";
            return false;
        }
        m_stock = stock;
        for (unsigned i = 0; i < stock.size(); ++i)
            require_native(sim.send_value(inputs[i], stock[i]), "EXECUTION_ERROR", "Send prospective stock");
        require_native(sim.send_value(init, 0.), "EXECUTION_ERROR", "Initialize prospective campaign");
        return true;
    }

    unsigned complete(const irt::simulation& sim, const irt::message& completion,
                      double opening, bool gain_rule, unsigned microstep)
    {
        protocol(init_step > request_step && run_step > init_step && microstep > run_step &&
                 !response_step && completion[1] == programs && completion[2] == 1.,
                 "Invalid prospective completion event");
        response_step = microstep;
        const auto started = clock::now();
        const auto& resource = sim.sims.get(m_resource);
        const auto& children = resource.embedded_sims;
        protocol(children.size() == programs, "Incomplete prospective cohort");
        unsigned seen = 0, valid = 0, index = 0;
        for (const auto id : children) {
            const auto action = m_plan.order[index];
            const auto& child = children.get<irt::simulation>(id);
            const auto action_factor = *resource.factors.begin();
            protocol(child.parameters[resource.factors.get<model_id>(action_factor)].reals[0] == action,
                     "Prospective program identity differs");
            auto& result = m_results[action];
            const auto progress = children.get<resource_type::execution_result>(id);
            result.status = progress.outcome;
            result.calls = static_cast<unsigned>(progress.run_calls);
            result.scenario = index++;
            seen |= 1u << action;
            if (result.status != outcome::success) continue;
            ++valid;
            const auto& history = children.get<resource_type::simulation_observation>(id);
            auto sample = resource.selections.begin();
            const auto read = [&] {
                const auto* record = history.get(resource.selections.get<model_id>(*sample++));
                protocol(record && !record->values.empty(), "Missing prospective observation");
                const auto value = record->compute_result(irt::criteria_type::max_last);
                protocol(std::isfinite(value) && value >= 0., "Invalid prospective observation");
                return value;
            };
            result.cash = opening;
            result.admissible = true;
            for (unsigned i = 0; i < m_plan.horizon; ++i) {
                const auto& terms = m_plan.schedules[action][i];
                auto& cycle = result.cycles[i];
                cycle.kg = read();
                cycle.stock = {read(), read()};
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
        }
        protocol(seen == 7 && valid == completion[0], "Prospective status differs from native manifest");
        aggregation = clock::now() - started;
        const auto deciding = clock::now();
        unsigned selected = 0;
        if (valid != programs) {
            m_fallback = "candidate-failed";
        } else {
            const auto score = [&](unsigned i) { return gain_rule ? m_results[i].gain : m_results[i].kg; };
            for (const unsigned action : {1U, 2U})
                if (m_results[action].admissible &&
                    (score(action) > score(selected) || (!gain_rule && !selected && score(action) == score(0))))
                    selected = action;
        }
        selection = clock::now() - deciding;
        return selected;
    }

    const char* fallback() const { return m_fallback; }
    const auto& initial_stock() const { return m_stock; }
    const auto& results() const { return m_results; }
};
}
