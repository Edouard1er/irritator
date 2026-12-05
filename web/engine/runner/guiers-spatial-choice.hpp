#pragma once

#include "guiers-anticipation.hpp"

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
    enum class signal { cash, financial, decision, estimate, gain, observation, update, init, run, response };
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
        const guiers_anticipation::plan* plan = nullptr;
        std::optional<guiers_anticipation::experiment> experiment;
    };

public:
    explicit choices(irt::simulation& sim, const std::optional<adaptive_knowledge>& knowledge)
        : m_sim(sim), m_sink(make<irt::counter>()), m_knowledge(knowledge)
    {
        if (m_knowledge)
            for (const auto& [key, initial] : m_knowledge->initial)
                m_memory.emplace(key, memory_state{initial.kg});
    }

    unsigned add(opportunity op, double initial, bool has_previous,
                 const guiers_anticipation::plan* plan = nullptr)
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

        row entry{std::move(op), opening, snapshot};
        entry.plan = plan;
        if (plan) {
            entry.experiment.emplace(m_sim, *plan);
            m_models += 5;
        }
        const auto& rule = entry.op.rule;
        const auto filter = plan ? model_id{} : make<irt::candidate_filter>();
        const auto selector = plan ? make<irt::constant>() : make<irt::candidate_select>();
        entry.selector = selector;
        if (plan) {
            auto& experiment = *entry.experiment;
            m_sim.parameters[selector].set_constant(0., m_sim.limits.end());
            link(experiment.init, 0, experiment.wrapper, 0);
            link(experiment.run, 0, experiment.wrapper, 1);
            for (unsigned i = 0; i < experiment.inputs.size(); ++i)
                link(experiment.inputs[i], 0, experiment.wrapper, i + 3);
            link(experiment.wrapper, experiment.completion_port, m_sink, 0);
            link(selector, 0, m_sink, 0);
        } else {
            auto& filter_parameters = m_sim.parameters[filter];
            filter_parameters.integers[0] = 7;
            filter_parameters.integers[3] = 3;
            auto& selector_parameters = m_sim.parameters[selector];
            selector_parameters.integers[0] = rule == policy::proximity ? 1 : 0;
            selector_parameters.integers[1] = 1; // Wait for both score and action.
            selector_parameters.integers[2] = 1; // Empty cohort emits action zero.
            selector_parameters.integers[3] = 3;
            for (int port = 0; port < 3; ++port) link(filter, port, selector, port);
            link(selector, 0, m_sink, 0);
            link(constant_on(clock, rule == policy::gain ? 3. : 2.), 0, filter, 3);
            if (rule == policy::gain) {
                const auto zero = constant_on(snapshot, 0.);
                link(zero, 0, filter, 0);
                link(zero, 0, filter, 1);
                link(clock, 0, filter, 2);
            }
        }
        for (unsigned i = 0; i < entry.op.alternatives.size(); ++i) {
            const auto& a = entry.op.alternatives[i];
            const unsigned action = i + 1;
            const auto financial = numeric(10, 1, 0., a.expected.cost() + entry.op.minimum, action);
            entry.financial[i] = financial;
            link(snapshot, 0, financial, 0);
            link(financial, 0, m_sink, 0);
            if (plan) {
                if (m_knowledge) {
                    const auto scoring = adaptive_score(entry, i, 0.);
                    link(scoring, 0, m_sink, 0);
                    link(entry.learning_by_zone[i].snapshot, 0, m_sink, 0);
                }
                continue;
            }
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
        observe_return(index, i, settled, quantities);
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

    void observe_return(unsigned index, unsigned i, model_id settled, const std::vector<model_id>& quantities)
    {
        auto total = quantities.at(0);
        for (unsigned q = 1; q < quantities.size(); ++q)
            total = combine(1, total, quantities[q]);
        auto& trace = m_rows.at(index).learning_by_zone.at(i);
        trace.observation = combine(0, total, settled);
        if (!m_knowledge) link(trace.observation, 0, m_sink, 0);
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
            if (row.experiment) {
                const auto& experiment = *row.experiment;
                watch<irt::constant>(row.selector, i, signal::decision);
                watch<irt::constant>(experiment.init, i, signal::init);
                watch<irt::constant>(experiment.run, i, signal::run);
                const auto& wrapper = irt::get_dyn<irt::simulation_wrapper>(m_sim.models.get(experiment.wrapper));
                m_ports.emplace(wrapper.y[experiment.completion_port], publication{i, 0, signal::response});
            } else {
                watch<irt::candidate_select>(row.selector, i, signal::decision);
            }
            for (unsigned a = 0; a < row.op.alternatives.size(); ++a) {
                watch<irt::event_operator>(row.financial[a], i, signal::financial, a);
                const auto& trace = row.learning_by_zone[a];
                if (m_knowledge || row.experiment)
                    watch<irt::event_operator>(trace.observation, i, signal::observation, a);
                if (!m_knowledge) continue;
                watch<irt::value_memory>(trace.snapshot, i, signal::estimate, a);
                watch<irt::event_operator>(trace.gain, i, signal::gain, a);
                watch<irt::value_memory>(trace.updated, i, signal::update, a);
            }
        }
    }

    template<class OnDecision>
    void step(unsigned microstep, OnDecision resolve, guiers_anticipation::clock::duration elapsed = {})
    {
        std::set<unsigned> ready;
        bool initialized = false, ran = false;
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
                if (row.experiment) ready.insert(index);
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
                if (row.experiment) ready.insert(index);
                break;
            }
            case signal::init:
                row.experiment->init_step = microstep;
                initialized = true;
                require_native(m_sim.send_value(row.experiment->run, 0.), "EXECUTION_ERROR", "Run prospective campaign");
                break;
            case signal::run:
                row.experiment->run_step = microstep;
                ran = true;
                break;
            case signal::response: {
                const auto action = row.experiment->complete(m_sim, m_sim.active_output_messages[i],
                    *row.cash, row.op.rule == policy::gain, microstep);
                publish(row, action);
                break;
            }
            case signal::observation:
                observe_return(row, a, value, microstep);
                break;
            default:
                observe_knowledge(index, a, kind, value, microstep);
                if (row.experiment && kind == signal::gain) ready.insert(index);
                break;
            }
        }
        if (initialized) m_anticipation_initialization += elapsed;
        if (ran) m_anticipation_execution += elapsed;
        for (const auto index : ready) {
            auto& row = m_rows[index];
            if (row.experiment->request_step || !row.affordable[0] || !row.affordable[1]) continue;
            const auto& states = row.learning_by_zone;
            if (m_knowledge && (!states[0].gain_value || !states[1].gain_value)) continue;
            const std::array<double, 2> expected{expected_kg(row, 0), expected_kg(row, 1)};
            if (!row.experiment->request(m_sim, expected, microstep)) publish(row, 0);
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
        write_anticipation_timings(writer);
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
            const auto* fallback = row.experiment ? row.experiment->fallback() : nullptr;
            writer.Key("reason"); writer.String(fallback ? "anticipation-fallback" : *row.selected ? rule :
                row.experiment ? "anticipation-base" : op.rule == policy::habit ? "habit-unavailable" :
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
                writer.Key("expectedKg"); writer.Double(expected_kg(row, i));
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
            writer.EndArray();
            if (row.experiment) write_anticipation(writer, row);
            writer.EndObject();
        }
        writer.EndArray(); writer.EndObject();
    }

private:
    static double expected_kg(const row& row, unsigned i)
    {
        return row.learning_by_zone[i].estimate_kg.value_or(row.op.alternatives[i].expected_kg);
    }

    template<class Writer>
    void write_anticipation_timings(Writer& writer) const
    {
        if (m_rows.empty() || !m_rows.front().experiment) return;
        using guiers_anticipation::clock;
        const auto ms = [](clock::duration value) { return std::chrono::duration<double, std::milli>(value).count(); };
        clock::duration construction{}, aggregation{}, selection{};
        const bool experimental = m_rows.front().plan->experimental;
        unsigned count = 0, prototypes = 0, candidate_models = 0, run_calls = 0;
        for (const auto& row : m_rows) {
            const auto& experiment = *row.experiment;
            construction += experiment.construction;
            aggregation += experiment.aggregation;
            selection += experiment.selection;
            prototypes += experiment.child_models;
            if (experiment.response_step) {
                const auto candidates = static_cast<unsigned>(row.plan->order.size());
                count += candidates;
                candidate_models += candidates * experiment.child_models;
                for (const auto program : row.plan->order) run_calls += experiment.results()[program].calls;
            }
        }
        writer.Key("anticipation"); writer.StartObject();
        writer.Key("provenance"); writer.String(m_rows.front().plan->exchange ? "native-simulation-wrapper-guiers-10b-v1" :
                                               experimental ? "native-simulation-wrapper-guiers-10a-v1" :
                                                               "native-simulation-wrapper-guiers-9b.4-v1");
        writer.Key("constructionMs"); writer.Double(ms(construction));
        writer.Key("initializationBagsMs"); writer.Double(ms(m_anticipation_initialization));
        writer.Key("executionBagsMs"); writer.Double(ms(m_anticipation_execution));
        writer.Key("aggregationMs"); writer.Double(ms(aggregation));
        writer.Key("selectionMs"); writer.Double(ms(selection));
        writer.Key("experiments"); writer.Uint(count);
        if (experimental) {
            writer.Key("prototypeModels"); writer.Uint(prototypes);
            writer.Key("candidateModels"); writer.Uint(candidate_models);
            writer.Key("childRunCalls"); writer.Uint(run_calls);
        }
        writer.EndObject();
    }

    template<class Writer>
    static void write_anticipation(Writer& writer, const row& row)
    {
        using namespace guiers_anticipation;
        const auto& plan = *row.plan;
        const auto& experiment = *row.experiment;
        writer.Key("anticipation"); writer.StartObject();
        writer.Key("requestedHorizon"); writer.Uint(plan.requested_horizon);
        writer.Key("horizon"); writer.Uint(plan.horizon);
        writer.Key("maxChildRunCalls"); writer.Uint(plan.budget);
        if (plan.experimental) {
            writer.Key("model"); writer.String(plan.model_name());
            writer.Key("programSet"); writer.String(plan.mixed ? "mixed" : "repeated");
            writer.Key("maxCampaignRunCalls"); writer.Uint(plan.campaign_budget());
            writer.Key("prototypeModels"); writer.Uint(experiment.child_models);
            writer.Key("selectedProgram");
            if (const auto selected = experiment.selected_program()) writer.String(plan.name(*selected));
            else writer.Null();
        }
        if (plan.exchange) {
            writer.Key("redistribution"); writer.StartObject();
            writer.Key("gamma"); writer.Double(plan.exchange->gamma);
            writer.Key("provenance"); writer.String(plan.exchange->provenance.c_str());
            writer.Key("capacityAssumption"); writer.String(capacity_assumption);
            writer.EndObject();
        }
        writer.Key("rule"); writer.String(row.op.rule == policy::gain ? "gain" : "capture");
        writer.Key("fallback");
        if (const auto reason = experiment.fallback()) writer.String(reason); else writer.Null();
        writer.Key("requestMicrostep"); writer.Uint(experiment.request_step);
        writer.Key("initializationMicrostep"); writer.Uint(experiment.init_step);
        writer.Key("executionMicrostep"); writer.Uint(experiment.run_step);
        writer.Key("responseMicrostep"); writer.Uint(experiment.response_step);
        writer.Key("initial"); writer.StartArray();
        for (unsigned i = 0; i < 2; ++i) {
            const auto& alt = row.op.alternatives[i];
            writer.StartObject();
            writer.Key("zone"); writer.String(alt.zone.c_str());
            writer.Key("expectedKg"); writer.Double(expected_kg(row, i));
            writer.Key("estimateProvenance"); writer.String(alt.expected.provenance.c_str());
            writer.Key("observationCount"); writer.Uint(row.learning_by_zone[i].count_at_read);
            if (plan.depletion()) {
                writer.Key("stockKg");
                if (const auto& stock = experiment.initial_stock()) writer.Double((*stock)[i]); else writer.Null();
                writer.Key("eta"); writer.Double(plan.fractions[i].eta);
                writer.Key("etaProvenance"); writer.String(plan.fractions[i].provenance.c_str());
            }
            writer.EndObject();
        }
        writer.EndArray();
        writer.Key("candidates"); writer.StartArray();
        for (const auto program : plan.order) {
            const auto& result = experiment.results()[program];
            writer.StartObject();
            writer.Key("program"); writer.String(plan.name(program));
            if (plan.experimental) {
                writer.Key("zoneSequence"); writer.StartArray();
                for (unsigned i = 0; i < plan.horizon; ++i) {
                    const auto action = plan.action(program, i);
                    if (action) writer.String(row.op.alternatives[action - 1].zone.c_str());
                    else writer.Null();
                }
                writer.EndArray();
            }
            writer.Key("scenario");
            if (experiment.response_step) writer.Uint(result.scenario); else writer.Null();
            writer.Key("status"); writer.String(!experiment.response_step ? "not-run" :
                result.status == outcome::success ? "success" : result.status == outcome::budget_exceeded ?
                "budget-exceeded" : result.status == outcome::canceled ? "canceled" :
                result.status == outcome::numerical_invalid ? "numerical-invalid" : "unavailable");
            writer.Key("runCalls"); writer.Uint(result.calls);
            writer.Key("admissible"); writer.Bool(result.admissible);
            if (result.status == outcome::success) {
                writer.Key("captureKg"); writer.Double(result.kg);
                writer.Key("expenses"); writer.Double(result.spent);
                writer.Key("gain"); writer.Double(result.gain);
                writer.Key("cashAfter"); writer.Double(result.cash);
                if (plan.experimental) { writer.Key("score"); writer.Double(result.score); }
            }
            writer.Key("cycles"); writer.StartArray();
            for (unsigned i = 0; i < plan.horizon; ++i) {
                const auto& terms = plan.schedules[plan.action(program, i)][i];
                writer.StartObject();
                writer.Key("internalTime"); writer.Uint(i + 1);
                writer.Key("departureDay"); writer.Double(terms.day);
                writer.Key("returnDay"); writer.Double(terms.return_day);
                writer.Key("permitted"); writer.Bool(terms.permitted);
                writer.Key("available"); writer.Bool(terms.available);
                writer.Key("minimumCash"); writer.Double(terms.minimum);
                writer.Key("fuel"); writer.Double(terms.fuel);
                writer.Key("other"); writer.Double(terms.other);
                writer.Key("fishPrice"); writer.Double(terms.price);
                writer.Key("soldFraction"); writer.Double(terms.sold_fraction);
                if (result.status == outcome::success) {
                    const auto& cycle = result.cycles[i];
                    writer.Key("captureKg"); writer.Double(cycle.kg);
                    if (plan.depletion()) {
                        writer.Key("stockKg"); writer.StartArray();
                        for (const auto stock : cycle.stock) writer.Double(stock);
                        writer.EndArray();
                    }
                    if (cycle.exchange) {
                        writer.Key("exchange"); writer.StartObject();
                        writer.Key("transferToFirstZoneKg"); writer.Double(cycle.exchange->to_a);
                        writer.Key("stockAfterKg"); writer.StartArray();
                        for (const auto stock : cycle.exchange->stock) writer.Double(stock);
                        writer.EndArray();
                        writer.EndObject();
                    }
                    writer.Key("affordable"); writer.Bool(cycle.affordable);
                    writer.Key("revenue"); writer.Double(cycle.revenue);
                    writer.Key("cashAfter"); writer.Double(cycle.cash);
                }
                writer.EndObject();
            }
            writer.EndArray();
            writer.EndObject();
        }
        writer.EndArray();
        const auto action = *row.selected;
        const auto selected = experiment.selected_program();
        writer.Key("realizedKg");
        const auto observed = action ? row.learning_by_zone[action - 1].observed_kg : std::nullopt;
        if (observed) writer.Double(*observed); else writer.Null();
        writer.Key("firstCycleErrorKg");
        if (observed && selected)
            writer.Double(*observed - experiment.results()[*selected].cycles[0].kg);
        else writer.Null();
        writer.EndObject();
    }

    void publish(row& row, unsigned action)
    {
        require_native(m_sim.send_value(row.selector, action), "EXECUTION_ERROR", "Publish prospective choice");
    }

    static void observe_return(row& row, unsigned a, double value, unsigned microstep)
    {
        auto& trace = row.learning_by_zone[a];
        if (row.selected != a + 1 || trace.observed_kg || value < 0.)
            throw run_error("SPATIAL_CHOICE_PROTOCOL", "Unexpected cycle observation");
        trace.observed_kg = value;
        trace.observation_step = microstep;
    }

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
    guiers_anticipation::clock::duration m_anticipation_initialization{}, m_anticipation_execution{};
};
}
