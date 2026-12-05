#pragma once

#include "guiers-bstar-evidence.hpp"
#include "guiers-model-selection.hpp"

namespace guiers_bstar {

struct autonomy_definition {
    evidence_definition evidence;
    endpoint opportunity, wait, committed, settled, requested, current;
    std::array<endpoint, representations + 1> snapshot, delivery;
};

inline auto make_autonomy(irt::component_access& ids, unsigned initial = 0, bool fixed = false,
                          std::array<unsigned, representations> delivery_steps = {})
{
    autonomy_definition result{};
    const auto evidence = result.evidence = make_evidence(ids, true);
    auto& component = ids.components[evidence.id];
    auto& graph = ids.generic_components.get(component.id.generic_id);
    if (!graph.connections.reserve(384)) throw std::runtime_error("Cannot reserve GuiersAutonomy couplings");
    using port = irt::connection::port;
    const auto check = [](const irt::status& status) {
        if (!status) throw std::runtime_error("Cannot build GuiersAutonomy");
    };
    const auto atom = [&](std::string_view name, dynamics_type type) {
        if (!graph.grow_children()) throw std::runtime_error("Cannot allocate GuiersAutonomy atom");
        const auto id = graph.children.get_id(graph.alloc(type));
        graph.children_names[id] = name;
        graph.children_parameters[id].init_from(type);
        return endpoint{id, 0};
    };
    const auto link = [&](endpoint from, endpoint to) {
        check(graph.connect(graph.children.get(from.atom), port{.model = from.port},
                            graph.children.get(to.atom), port{.model = to.port}));
    };
    const auto input = [&](std::string_view name, endpoint to) {
        check(graph.connect_input(component.get_or_add_x(name), graph.children.get(to.atom), port{.model = to.port}));
    };
    const auto output = [&](std::string_view name, endpoint from) {
        check(graph.connect_output(component.get_or_add_y(name), graph.children.get(from.atom), port{.model = from.port}));
    };
    const auto tag = [&](const std::string& name, int identity = 0, bool preserve_campaign = false) {
        const auto id = atom(name, dynamics_type::event_tag);
        auto& p = graph.children_parameters[id.atom];
        p.reals[0] = identity;
        p.integers[0] = preserve_campaign;
        return id;
    };
    const auto memory = [&](const std::string& name, double value = 0.) {
        const auto id = atom(name, dynamics_type::value_memory);
        graph.children_parameters[id.atom].reals[0] = value;
        link(evidence.reset, {id.atom, 2});
        return id;
    };
    const auto numeric = [&](const std::string& name, int op, int mask, double rhs = 0.) {
        const auto id = atom(name, dynamics_type::event_operator);
        auto& p = graph.children_parameters[id.atom];
        p.integers[0] = op;
        p.integers[1] = mask;
        p.reals[1] = rhs;
        link(evidence.reset, {id.atom, 4});
        return id;
    };
    const auto unary = [&](const std::string& name, int op, endpoint a, double rhs = 0.) {
        const auto id = numeric(name, op, 1, rhs);
        link(a, id);
        return id;
    };
    const auto binary = [&](const std::string& name, int op, endpoint a, endpoint b) {
        const auto id = numeric(name, op, 3);
        link(a, id);
        link(b, {id.atom, 1});
        return id;
    };

    // Complete the frame under its original zone/opportunity. One trigger
    // reads every staged field, then equal-length paths commit all registers.
    std::array fields{evidence.mean[0], evidence.mean[1], evidence.mean[2], evidence.count[0]};
    for (unsigned i = 0; i < representations; ++i)
        for (unsigned step = 0; step < delivery_steps[i]; ++step)
            fields[i] = unary("deliver" + std::to_string(i) + "_" + std::to_string(step), 0, fields[i]);
    result.delivery = fields;
    const auto first_pair = binary("firstTwoMeans", 0, fields[0], fields[1]);
    const auto last_pair = binary("lastMeanAndCount", 0, fields[2], fields[3]);
    const auto publish = binary("completeSnapshot", 0, first_pair, last_pair);
    const auto publish_count = memory("stagedCount");
    link(fields.back(), publish_count);
    link(publish, {publish_count.atom, 1});
    result.committed = unary("snapshotCommitted", 0, publish_count);
    output("commit", result.committed);

    // An eager read samples the latest committed frame. The guarded input
    // carries [new opportunity, previous zone, previous opportunity]. Wait
    // for publication on admission, or for all three status reports on refusal.
    const auto verified0 = unary("verified0", 9, evidence.paired_status[0], 1.);
    const auto verified1 = unary("verified1", 9, evidence.paired_status[1], 1.);
    const auto verified2 = unary("verified2", 9, evidence.paired_status[2], 1.);
    const auto first_statuses = binary("firstTwoStatuses", 13, verified0, verified1);
    const auto all_verified = binary("allVerified", 13, first_statuses, verified2);
    const auto refused = unary("rowRefused", 15, all_verified);
    const auto omitted = unary("omittedFrame", 4, refused, 1.);
    auto& omission = graph.children_parameters[omitted.atom];
    omission.integers[1] = 3;
    link(refused, {omitted.atom, 1}); // 0/0 stays on the diagnostic port
    result.settled = numeric("settledObservation", 0, 1);
    link(omitted, result.settled);
    link(publish_count, result.settled);
    output("settle", result.settled);
    const auto held = numeric("guardedOpportunity", 0, 3);
    result.wait = held;
    link(result.settled, {held.atom, 1});
    input("wait", held);
    const auto opportunity = result.opportunity = tag("opportunityKey");
    link(held, opportunity);
    link(held, {opportunity.atom, 2});
    input("opp", opportunity);
    input("opp", {opportunity.atom, 2});
    const auto once = atom("oncePerOpportunity", dynamics_type::group_aggregate);
    auto& singleton = graph.children_parameters[once.atom];
    singleton.integers[0] = 0;
    singleton.integers[2] = 1;
    singleton.reals[0] = 0.; // end carries [expected,0,opportunity]
    const auto group = unary("opportunityGroup", 3, opportunity, 0.);
    const auto one = unary("oneOpportunity", 1, group, 1.);
    link(group, once);
    link(opportunity, {once.atom, 2});
    link(one, {once.atom, 5});
    link(evidence.reset, {once.atom, 7});
    const auto request = tag("selectionRequest");
    link(once, request);
    result.requested = request;

    for (unsigned i = 0; i < fields.size(); ++i) {
        const auto suffix = std::to_string(i);
        const auto staged = i == representations ? publish_count : memory("stagedMean" + suffix);
        if (i != representations) {
            link(fields[i], staged);
            link(publish, {staged.atom, 1});
        }
        const auto key = tag("latestFrameKey" + suffix);
        const auto latest = memory("latestFrame" + suffix);
        link(staged, key);
        link(key, latest);
        link(request, {latest.atom, 1});
        const auto keyed = result.snapshot[i] = tag("decisionField" + suffix);
        link(latest, keyed);
        link(request, {keyed.atom, 2});
        output("used" + suffix, keyed);
    }

    result.current = memory("currentModel", initial);
    graph.children.get(result.current.atom).flags.set(irt::child_flags::configurable);
    const auto store = tag("currentKey");
    link(evidence.selected, store);
    link(store, result.current);
    link(request, {result.current.atom, 1});
    const auto current = tag("currentAtDecision");
    link(result.current, current);
    link(request, {current.atom, 2});

    const auto first_min = binary("firstMinimum", 5, result.snapshot[0], result.snapshot[1]);
    const auto minimum = binary("globalMinimum", 5, first_min, result.snapshot[2]);
    const auto hold = unary("belowMinimumCount", 8, result.snapshot.back(),
                            fixed ? 4097. : guiers_selection::minimum_observations);
    for (unsigned i = 0; i < representations; ++i) {
        const auto suffix = std::to_string(i);
        const auto gap = binary("gap" + suffix, 2, result.snapshot[i], minimum);
        const auto in_band = unary("inBand" + suffix, 11, gap, guiers_selection::score_tolerance_kg);
        const auto eligible = binary("eligible" + suffix, 14, in_band, hold);
        const auto excluded = unary("outsideBand" + suffix, 15, eligible);
        const auto penalty = unary("bandPenalty" + suffix, 3, excluded, 8.);
        const auto incumbent = unary("isCurrent" + suffix, 9, current, i);
        const auto bonus = unary("currentBonus" + suffix, 3, incumbent, -4.);
        const auto priority = unary("canonicalPriority" + suffix, 1, bonus, i + 1.);
        const auto rank = binary("rank" + suffix, 1, priority, penalty);
        const auto label = tag("candidateKey" + suffix, i, true);
        link(rank, label);
        link(label, evidence.score);
    }
    const auto seal = numeric("modelCohortSize", 0, 0);
    auto& p = graph.children_parameters[seal.atom];
    p.integers[2] = 0;
    p.reals[0] = representations;
    // Use the tagged field as the trigger, so the seal retains the opportunity.
    link(result.snapshot.back(), {seal.atom, 2});
    link(seal, evidence.seal);
    return result;
}

}
