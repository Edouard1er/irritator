#pragma once

#include <irritator/modeling.hpp>

#include <array>
#include <stdexcept>
#include <string>

namespace guiers_bstar {
using irt::child_id;
using irt::dynamics_type;

inline constexpr unsigned representations = 3;
struct endpoint {
    child_id atom;
    int port;
};

// One occurrence owns one comparable cohort for one account. Payload identity
// is the stable zone and campaign is the opportunity, in that account's namespace.
struct evidence_definition {
    irt::component_id id;
    std::array<endpoint, representations> forecast, paired_status, error, mean, count, snapshot;
    endpoint observation, deadline, confirmation, read, score, seal, selected;
};

inline auto make_evidence(irt::component_access& ids)
{
    using port = irt::connection::port;
    using guiers_bstar::endpoint;
    evidence_definition result{};
    result.id = ids.alloc_generic_component();
    auto& component = ids.components[result.id];
    component.name = "GuiersEvidence";
    auto& graph = ids.generic_components.get(component.id.generic_id);

    const auto atom = [&](std::string_view name, dynamics_type type) {
        const auto id = graph.children.get_id(graph.alloc(type));
        graph.children_names[id] = name;
        graph.children_parameters[id].init_from(type);
        return id;
    };
    const auto numeric = [&](const std::string& name, int operation, int required) {
        const auto id = atom(name, dynamics_type::event_operator);
        auto& p = graph.children_parameters[id];
        p.integers[0] = operation;
        p.integers[1] = required;
        return id;
    };
    const auto link = [&](endpoint from, endpoint to) {
        return graph.connect(graph.children.get(from.atom), port{.model = from.port},
                             graph.children.get(to.atom), port{.model = to.port});
    };
    const auto input = [&](std::string_view name, endpoint to) {
        return graph.connect_input(component.get_or_add_x(name), graph.children.get(to.atom),
                                   port{.model = to.port});
    };
    const auto output = [&](std::string_view name, endpoint from) {
        return graph.connect_output(component.get_or_add_y(name), graph.children.get(from.atom),
                                    port{.model = from.port});
    };
    const auto check = [](const irt::status& status) {
        if (!status) throw std::runtime_error("Cannot build GuiersEvidence");
    };

    // Shared ingress atoms preserve tags and expose one port per common field.
    result.deadline = {numeric("deadline", 0, 1), 0};
    result.observation = {numeric("observation", 0, 1), 0};
    result.confirmation = {numeric("confirmation", 0, 1), 0};
    result.read = {atom("snapshotRequest", dynamics_type::event_tag), 0};
    check(input("due", result.deadline));
    check(input("return", result.observation));
    check(input("actual", result.confirmation));
    check(input("read", result.read));
    const auto reset = atom("reset", dynamics_type::event_tag);
    check(input("reset", {reset, 0}));
    for (auto ep : {result.deadline, result.observation, result.confirmation})
        check(link({reset, 0}, {ep.atom, 4}));

    std::array<child_id, representations> reductions;
    for (unsigned m = 0; m < representations; ++m) {
        const auto suffix = std::to_string(m);
        const auto pair = atom("pair" + suffix, dynamics_type::temporal_pair);
        auto& spec = graph.children_parameters[pair];
        spec.integers[0] = 0; // the adapter confirms the executed activity
        spec.integers[1] = 0; // the window is declared by its absolute closing date
        const auto difference = numeric("difference" + suffix, 2, 3);
        const auto ae = numeric("absoluteError" + suffix, 16, 1);
        const auto mae = reductions[m] = atom("mae" + suffix, dynamics_type::campaign_aggregate);
        auto& aggregate = graph.children_parameters[mae];
        aggregate.integers[0] = 3; // mean
        aggregate.integers[1] = 1; // streaming by original cycle keys
        const auto normalize = atom("latestKey" + suffix, dynamics_type::event_tag);
        const auto memory = atom("memory" + suffix, dynamics_type::value_memory);
        graph.children.get(memory).flags.set(irt::child_flags::configurable);
        result.forecast[m] = {pair, 0};
        result.paired_status[m] = {pair, 2};
        result.error[m] = {ae, 0};
        result.mean[m] = {mae, 0};
        result.count[m] = {mae, 2};
        result.snapshot[m] = {memory, 0};
        check(input("pred" + suffix, result.forecast[m]));
        check(link(result.observation, {pair, 1}));
        check(link(result.deadline, {pair, 2}));
        check(link(result.confirmation, {pair, 5}));
        check(link({pair, 0}, {difference, 0}));
        check(link({pair, 1}, {difference, 1}));
        check(link({difference, 0}, {ae, 0}));
        check(link(result.mean[m], {normalize, 0}));
        check(link({normalize, 0}, {memory, 0}));
        check(link(result.read, {memory, 1}));
        for (const auto target : {endpoint{pair, 8}, endpoint{difference, 4},
                                  endpoint{ae, 4}, endpoint{mae, 2}, endpoint{memory, 2}})
            check(link({reset, 0}, target));
        check(output("pair" + suffix, result.paired_status[m]));
        check(output("ae" + suffix, result.error[m]));
        check(output("mean" + suffix, result.mean[m]));
        check(output("count" + suffix, result.count[m]));
        check(output("snap" + suffix, result.snapshot[m]));
    }
    // Each mean accepts its own error only after both peers have an error
    // under the same key. Both joins pass the left operand on port zero.
    for (unsigned m = 0; m < representations; ++m) {
        const auto suffix = std::to_string(m);
        const auto peers = numeric("peerErrors" + suffix, 0, 3);
        const auto joined = numeric("commonError" + suffix, 0, 3);
        check(link(result.error[(m + 1) % representations], {peers, 0}));
        check(link(result.error[(m + 2) % representations], {peers, 1}));
        check(link(result.error[m], {joined, 0}));
        check(link({peers, 0}, {joined, 1}));
        check(link({joined, 0}, {reductions[m], 0}));
        check(link({reset, 0}, {peers, 4}));
        check(link({reset, 0}, {joined, 4}));
    }
    const auto selector = atom("chooseModel", dynamics_type::candidate_select);
    auto& p = graph.children_parameters[selector];
    p.integers[0] = 1;
    p.integers[1] = 0; // the winning identity is the model
    p.integers[2] = 0;
    result.score = {selector, 0};
    result.seal = {selector, 2};
    result.selected = {selector, 1};
    check(input("score", result.score));
    check(input("seal", result.seal));
    check(output("model", result.selected));
    check(link({reset, 0}, {selector, 3}));
    return result;
}
}
