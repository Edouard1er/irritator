// Copyright (c) 2026 INRAE Distributed under the Boost Software License,
// Version 1.0. (See accompanying file LICENSE_1_0.txt or copy at
// http://www.boost.org/LICENSE_1_0.txt)

#include <irritator/modeling.hpp>

#include "utils.hpp"

#include <boost/ut.hpp>
#include <fmt/format.h>

#include <array>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <memory>

using namespace boost::ut;
using namespace std::string_view_literals;

namespace {

constexpr auto registered_name = "user";
constexpr auto library_name    = "mestests";

constexpr auto model_json = R"({"name":"linear","type":"simple","children":[
    {"id":0,"name":"X","configurable":true,"observable":true,
     "type":"qss3_integrator","dynamics":{"X":0.0,"dQ":0.01}},
    {"id":1,"name":"slope","configurable":true,"type":"constant",
     "dynamics":{"value":2.0,"offset":0.0,"type":"constant"}}],
    "connections":[{"type":"internal","source":1,"port-source":0,
                    "destination":0,"port-destination":0}]})"sv;

constexpr auto child_project_json = R"({
    "begin":0.0,"end":10.0,"component-type":"simple","component-path":"user",
    "component-directory":"mestests","component-file":"linear.irt",
    "parameters":{"global":[
        {"name":"X","access":["X"],
         "parameter":{"real":[200.0,0.25,0.0,0.0],"integer":[0,0,0,0]}},
        {"name":"slope","access":["slope"],
         "parameter":{"real":[99.0,0.0,0.0,0.0],"integer":[0,0,0,0]}}]}})"sv;

constexpr auto parent_project_json = R"({
    "begin":0.0,"end":10.0,"component-type":"simple","component-path":"user",
    "component-directory":"mestests","component-file":"wrapper.irt"})"sv;

struct wrapper_layout {
    bool scenario_results = false;
    bool dynamic_plan     = false;
    bool execution_status = false;
};

void write_fixture(const std::filesystem::path& path, std::string_view json)
{
    std::ofstream stream(path);
    expect(fatal(static_cast<bool>(stream << json)));
}

struct campaign_fixture {
    irt::temp_path_with_unlink temp{ "wrappercampaign"sv };
    std::filesystem::path      directory = std::filesystem::path(temp.sv()) /
                                      library_name;

    explicit campaign_fixture(bool second_selection)
    {
        expect(fatal(temp.success()));
        std::filesystem::create_directory(directory);
        write_fixture(directory / "linear.irt", model_json);
        write_fixture(directory / "linear.pirt", child_project_json);
        write_fixture(directory / "wrapper.pirt", parent_project_json);

        std::ofstream embedded(directory / "embedded.irt");
        embedded << R"({"name":"embedded","type":"simulation","path":"user",
            "directory":"mestests","file":"linear.pirt",
            "factors":[{"name":"slope","type":"fixed","access":["slope"],
                        "values":[3.0,4.0]}],
            "selections":[{"name":"X","access":["X"],"criteria":"max"})";
        if (second_selection)
            embedded << R"(,{"name":"Xmin","access":["X"],"criteria":"min"})";
        embedded << R"(],"objective":{"method":"simple","type":"maximize",
                       "simple-parameters":{"primary":"X"}}})";
        expect(fatal(static_cast<bool>(embedded)));
    }

    std::unique_ptr<irt::modeling> open_library(wrapper_layout layout) const
    {
        auto mod = std::make_unique<irt::modeling>();
        mod->files.write([&](auto& files) {
            const auto reg = files.alloc_registred(registered_name, 0);
            files.registred_paths.get(reg).path = temp.sv();
        });
        expect(fatal(mod->fill_components().has_value()));

        // Of the port options, only scenario-results is serialized in .irt.
        // Set the other two on the component before compilation.
        const auto configured = mod->ids.write([&](auto& ids) {
            for (const auto id : ids) {
                const auto& component = ids.components[id];
                if (component.name.sv() != "wrapper")
                    continue;
                auto& gen = ids.generic_components.get(component.id.generic_id);
                for (const auto& child : gen.children) {
                    if (child.type == irt::child_type::model and
                        child.id.mdl_type == irt::dynamics_type::simulation_wrapper) {
                        auto& p = gen.children_parameters[gen.children.get_id(child)];
                        p.reals[2] = layout.dynamic_plan;
                        p.reals[3] = layout.execution_status;
                    }
                }
                return true;
            }
            return false;
        });
        expect(fatal(configured));
        return mod;
    }

    void write_wrapper(bool scenario_results) const
    {
        std::ofstream wrapper(directory / "wrapper.irt");
        wrapper << R"({"name":"wrapper","type":"simple","children":[)";
        for (int occurrence : { 0, 1 }) {
            const auto name = occurrence == 0 ? "left" : "right";
            wrapper << R"({"id":)" << occurrence << R"(,"name":")" << name
                    << R"(","configurable":true,"type":"simulation_wrapper",
                    "dynamics":{"sim":{"path":"user","directory":"mestests",
                                        "file":"embedded.irt"},
                               "run-type":"complete","scenario-results":)"
                    << (scenario_results ? "1.0" : "0.0") << R"(}},)";
        }
        wrapper << R"(
            {"id":2,"name":"first","type":"constant",
             "dynamics":{"value":0.0,"offset":1.0,"type":"constant"}},
            {"id":3,"name":"second","type":"constant",
             "dynamics":{"value":0.0,"offset":2.0,"type":"constant"}}],
            "connections":[
              {"type":"internal","source":2,"port-source":0,
               "destination":0,"port-destination":1},
              {"type":"internal","source":3,"port-source":0,
               "destination":1,"port-destination":1}]})";
        expect(fatal(static_cast<bool>(wrapper)));
    }
};

irt::project reopen(const irt::modeling& mod)
{
    auto loaded = mod.ids.read([&](const auto& ids, auto) {
        return mod.files.read([&](const auto& files, auto) {
            return irt::project::load(files, ids, files.find_file(
                registered_name, library_name, "wrapper.pirt"));
        });
    });
    expect(fatal(loaded.has_value()));
    return std::move(*loaded);
}

void save(const irt::modeling& mod, irt::project& pj)
{
    const auto saved = mod.ids.read([&](const auto& ids, auto) {
        return mod.files.read([&](const auto& files, auto) {
            return pj.save(files, ids);
        });
    });
    expect(fatal(saved.has_value()));
}

struct wrapper_instance {
    irt::simulation_wrapper& dynamics;
    irt::parameter&          saved;
    irt::embedded_simulation_id resource_id;
    irt::embedded_simulation& resource;
};

wrapper_instance find_wrapper(irt::project& pj, irt::name_str name)
{
    const auto target = pj.get_model_path(irt::unique_id_path({ name }));
    expect(fatal(target.has_value()));
    const auto model = target->second;
    const auto parameter = pj.get_parameter(target->first, model);
    expect(fatal(pj.parameters.exists(parameter)));
    const auto resource_id = irt::enum_cast<irt::embedded_simulation_id>(
        pj.sim.parameters[model].integers[irt::simulation_wrapper_tag::id]);
    expect(fatal(pj.sim.sims.exists(resource_id)));
    return { irt::get_dyn<irt::simulation_wrapper>(pj.sim.models.get(model)),
             pj.parameters.get<irt::parameter>(parameter), resource_id,
             pj.sim.sims.get(resource_id) };
}

void initialize(irt::project& pj, const irt::modeling& mod)
{
    const auto initialized = pj.simulation_init(mod);
    const int code = initialized.has_error() ? initialized.error().value() : 0;
    expect(fatal(eq(code, 0)));
}

void check_layout(const wrapper_instance& wrapper, wrapper_layout layout,
                  int inputs, int outputs)
{
    const auto& dyn = wrapper.dynamics;
    expect(dyn.x.size() == inputs);
    expect(dyn.y.size() == outputs);
    expect(dyn.scenario_results == layout.scenario_results);
    expect(dyn.dynamic_plan == layout.dynamic_plan);
    expect(dyn.execution_status == layout.execution_status);
    expect(dyn.sim_id == wrapper.resource_id);
}

void check_saved_layout(const wrapper_instance& wrapper, wrapper_layout layout)
{
    expect(wrapper.saved.reals[0] == static_cast<double>(layout.scenario_results));
    expect(wrapper.saved.reals[2] == static_cast<double>(layout.dynamic_plan));
    expect(wrapper.saved.reals[3] == static_cast<double>(layout.execution_status));
}

void check_trajectories(const irt::embedded_simulation& resource, double time)
{
    expect(fatal(resource.embedded_sims.size() == 2));
    const auto x = resource.selections.get<irt::model_id>(*resource.selections.begin());
    const auto factor = resource.factors.get<irt::model_id>(*resource.factors.begin());
    expect(resource.sim.parameters[factor].reals[irt::constant_tag::value] == 99.0);
    std::array<bool, 2> observed{};
    for (const auto id : resource.embedded_sims) {
        const auto& child = resource.embedded_sims.get<irt::simulation>(id);
        const auto& model = child.models.get(x);
        const auto& integrator = irt::get_dyn<irt::qss3_integrator>(model);
        const auto slope = child.parameters[factor].reals[irt::constant_tag::value];
        expect(fatal(slope == 3.0 or slope == 4.0));
        const auto index = slope == 3.0 ? 0u : 1u;
        expect(not observed[index]);
        observed[index] = true;
        expect(child.parameters[x].reals[irt::qss_integrator_tag::X] == 200.0);
        expect(integrator.dQ == 0.25);
        const auto value = integrator.observation(time, time - model.tl).value;
        expect(std::abs(value - (200.0 + slope * time)) < 1e-8)
          << fmt::format("t={}, factor={}, X={:.15g}", time, slope, value);
    }
}

void check_scenario_results_change(bool saved, bool compiled)
{
    using state = irt::simulation_wrapper::run_state;

    const campaign_fixture fixture(false);
    fixture.write_wrapper(saved);
    {
        const auto original = fixture.open_library({ .scenario_results = saved });
        auto pj = reopen(*original);
        save(*original, pj);
    }

    fixture.write_wrapper(compiled);
    const wrapper_layout layout{ .scenario_results = compiled };
    const auto mod = fixture.open_library(layout);
    auto pj = reopen(*mod);
    const auto left = find_wrapper(pj, "left");
    const auto right = find_wrapper(pj, "right");
    expect(left.resource_id != right.resource_id);
    for (const auto* wrapper : { &left, &right }) {
        check_saved_layout(*wrapper, { .scenario_results = saved });
        check_layout(*wrapper, layout, 3, compiled ? 6 : 2);
    }

    for (int run = 0; run < 2; ++run) {
        initialize(pj, *mod);
        for (const auto* wrapper : { &left, &right }) {
            expect(wrapper->dynamics.campaign == 0u);
            expect(wrapper->dynamics.state == state::initialized);
            check_trajectories(wrapper->resource, 0.0);
        }

        bool observed_independent_campaigns = false;
        for (int step = 0; step < 100 and not pj.sim.current_time_expired(); ++step) {
            expect(fatal(pj.sim.run().has_value()));
            if (left.dynamics.state == state::finish and
                right.dynamics.state == state::initialized) {
                observed_independent_campaigns = true;
                check_trajectories(left.resource, 10.0);
                check_trajectories(right.resource, 0.0);
            }
        }
        expect(pj.sim.current_time_expired());
        expect(observed_independent_campaigns);
        for (const auto* wrapper : { &left, &right }) {
            expect(wrapper->dynamics.state == state::finish);
            expect(wrapper->dynamics.campaign == (compiled ? 1u : 0u));
            check_trajectories(wrapper->resource, 10.0);
            check_saved_layout(*wrapper, { .scenario_results = saved });
            check_layout(*wrapper, layout, 3, compiled ? 6 : 2);
        }
    }
}

void check_port_options(wrapper_layout saved, wrapper_layout compiled,
                        int inputs, int outputs)
{
    // One factor and two selections satisfy the dynamic plan's minimum size.
    const campaign_fixture fixture(true);
    fixture.write_wrapper(saved.scenario_results);
    {
        const auto original = fixture.open_library(saved);
        auto pj = reopen(*original);
        save(*original, pj);
    }

    fixture.write_wrapper(compiled.scenario_results);
    const auto mod = fixture.open_library(compiled);
    auto pj = reopen(*mod);
    const auto left = find_wrapper(pj, "left");
    const auto right = find_wrapper(pj, "right");
    for (const auto* wrapper : { &left, &right }) {
        check_saved_layout(*wrapper, saved);
        check_layout(*wrapper, compiled, inputs, outputs);
        // Execution policy belongs to the bound resource, outside the .irt format.
        wrapper->resource.execution.enabled = compiled.execution_status;
    }
    for (int run = 0; run < 2; ++run) {
        initialize(pj, *mod);
        check_layout(left, compiled, inputs, outputs);
        check_layout(right, compiled, inputs, outputs);
    }
}

} // namespace

int main()
{
    using run = irt::simulation_wrapper::run_type;
    using tag = irt::simulation_wrapper_tag;

    "reopens a project with matching scenario results"_test = [] {
        check_scenario_results_change(true, true);
    };
    "reopens a project after enabling scenario results in the component"_test = [] {
        check_scenario_results_change(false, true);
    };
    "reopens a project after disabling scenario results in the component"_test = [] {
        check_scenario_results_change(true, false);
    };

    constexpr wrapper_layout scenarios{ true, false, false };
    constexpr wrapper_layout dynamic{ true, true, false };
    constexpr wrapper_layout status{ true, false, true };
    constexpr wrapper_layout all{ true, true, true };

    "adds dynamic plan ports on reopen"_test = [=] {
        check_port_options(scenarios, dynamic, 4, 9);
    };
    "removes dynamic plan ports on reopen"_test = [=] {
        check_port_options(dynamic, scenarios, 3, 8);
    };
    "adds execution status ports on reopen"_test = [=] {
        check_port_options(scenarios, status, 3, 13);
    };
    "removes execution status ports on reopen"_test = [=] {
        check_port_options(status, scenarios, 3, 8);
    };
    "keeps matching dynamic plan and execution status ports on reopen"_test = [=] {
        check_port_options(all, all, 4, 14);
    };
    "adds scenario results, dynamic plan and execution status ports together"_test = [=] {
        check_port_options({}, all, 4, 14);
    };
    "removes scenario results, dynamic plan and execution status ports together"_test = [=] {
        check_port_options(all, {}, 3, 3);
    };

    "reopens independent behavioral and numeric wrapper parameters"_test = [] {
        const campaign_fixture fixture(false);
        fixture.write_wrapper(false);
        const auto mod = fixture.open_library({});
        {
            auto original = reopen(*mod);
            find_wrapper(original, "left").saved.integers[tag::run] = irt::ordinal(run::during);
            find_wrapper(original, "right").saved.reals[1] = 1.0;
            save(*mod, original);
        }

        auto pj = reopen(*mod);
        const auto left = find_wrapper(pj, "left");
        const auto right = find_wrapper(pj, "right");
        for (int run_index = 0; run_index < 2; ++run_index) {
            initialize(pj, *mod);
            expect(left.dynamics.run == run::during);
            expect(left.dynamics.required_inputs == 0u);
            expect(right.dynamics.run == run::complete);
            expect(right.dynamics.required_inputs == 1u);
            check_layout(left, {}, 3, 2);
            check_layout(right, {}, 3, 2);
        }
    };
}
