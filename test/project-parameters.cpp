// Copyright (c) 2026 INRAE Distributed under the Boost Software License,
// Version 1.0. (See accompanying file LICENSE_1_0.txt or copy at
// http://www.boost.org/LICENSE_1_0.txt)

#include <irritator/modeling.hpp>
#include <irritator/simulation-player.hpp>

#include "utils.hpp"

#include <boost/ut.hpp>
#include <fmt/format.h>

#include <chrono>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <initializer_list>

using namespace std::string_view_literals;

namespace {

constexpr auto component_json = R"({"name":"param-test",
    "x":[{"name":"in", "x":0.0, "y":0.0}], "type":"simple",
    "children":[
        {"id":0, "name":"child-0", "configurable":true, "observable":true,
         "type":"qss3_integrator", "dynamics":{"X":0.0, "dQ":0.01}},
        {"id":1, "name":"slope", "configurable":true, "type":"constant",
         "dynamics":{"value":2.0, "offset":0.0, "type":"constant"}}
    ],
    "connections":[
        {"type":"internal", "source":1, "port-source":0,
         "destination":0, "port-destination":0},
        {"type":"input", "port":"in", "destination":0, "port-destination":1}
    ]})"sv;

constexpr auto project_json = R"({"begin":0.0, "end":10.0,
    "component-type":"simple", "component-path":"user",
    "component-directory":"mestests", "component-file":"param-test.irt",
    "parameters":{"global":[{"name":"child-0", "access":["child-0"],
        "parameter":{"real":[200.0,0.01,0.0,0.0], "integer":[0,0,0,0]}}]},
    "observations":{"global":[{"name":"New", "models":[{"name":"child-0",
        "access":["child-0"], "color":[0.5,0.5,0.5,0.0], "type":"line"}]}]}})"sv;

constexpr auto parent_json = R"({"name":"pair", "type":"simple", "children":[
    {"id":0, "name":"left", "type":"component", "component-type":"simple",
     "directory":"mestests", "file":"param-test.irt"},
    {"id":1, "name":"right", "type":"component", "component-type":"simple",
     "directory":"mestests", "file":"param-test.irt"}]})"sv;

constexpr auto embedded_json = R"({"name":"embedded", "type":"simulation",
    "path":"user", "directory":"mestests", "file":"param-test-project.pirt",
    "factors":[{"name":"slope", "type":"fixed", "access":["slope"], "values":[2.0]}],
    "selections":[{"name":"X", "access":["child-0"], "criteria":"max"}],
    "objective":{"method":"simple", "type":"maximize",
                 "simple-parameters":{"primary":"X"}}})"sv;

constexpr auto wrapper_json = R"({"name":"wrapper", "type":"simple", "children":[
    {"id":0, "name":"wrapper", "type":"simulation_wrapper", "configurable":true,
     "dynamics":{"sim":{"path":"user", "directory":"mestests", "file":"embedded.irt"},
                 "run-type":"complete", "factors":1, "selections":1}}]})"sv;

struct model_parameter {
    irt::model_id id;
    irt::parameter& value;
};

model_parameter find_parameter(irt::project& pj,
                               std::initializer_list<irt::name_str> path)
{
    using namespace boost::ut;

    const auto target = pj.get_model_path(irt::unique_id_path(path));
    expect(fatal(target.has_value()));
    const auto id = pj.get_parameter(target->first, target->second);
    expect(fatal(pj.parameters.exists(id)));
    return { target->second, pj.parameters.get<irt::parameter>(id) };
}

void check_value(const irt::project& pj,
                 const irt::model_id id,
                 const double t,
                 const double expected)
{
    using namespace boost::ut;

    const auto& mdl = pj.sim.models.get(id);
    const auto& dyn = irt::get_dyn<irt::qss3_integrator>(mdl);
    const auto sample = dyn.observation(t, t - mdl.tl);

    // A constant derivative gives an exact linear QSS polynomial. Allow for
    // accumulated double rounding across quantization events at dq = 0.01.
    constexpr auto tolerance = 1e-8;
    expect(std::abs(sample.value - expected) <= tolerance)
      << fmt::format("t={}, X={:.15g}, expected={}", t, sample.value, expected);
}

void run_to_end(irt::project& pj)
{
    using namespace boost::ut;

    for (int i = 0; i < 10'000 and not pj.sim.current_time_expired(); ++i)
        expect(fatal(pj.sim.run().has_value()));
    expect(fatal(pj.sim.current_time_expired()));
    expect(pj.sim.current_time() == 10.0);
}

} // namespace

int main(int argc, char** argv)
{
    using namespace boost::ut;

    const auto temp = irt::temp_path_with_unlink{ "project-parameters"sv };
    expect(fatal(temp.success()));
    const auto dir = std::filesystem::path(temp.sv()) / "mestests";
    std::filesystem::create_directories(dir);
    std::ofstream(dir / "param-test.irt") << component_json;
    std::ofstream(dir / "param-test-project.pirt") << project_json;
    std::ofstream(dir / "pair.irt") << parent_json;

    if (argc == 2) {
        const auto original = std::filesystem::path(argv[1]) / "mestests";
        for (const auto name : { "param-test.irt", "param-test-project.pirt" })
            std::filesystem::copy_file(original / name, dir / name,
                std::filesystem::copy_options::overwrite_existing);
    } else {
        std::ofstream(dir / "embedded.irt") << embedded_json;
        std::ofstream(dir / "wrapper.irt") << wrapper_json;
    }

    irt::modeling mod;
    mod.files.write([&](auto& fs) {
        const auto reg = fs.alloc_registred("user", 0);
        fs.registred_paths.get(reg).path = temp.sv();
    });
    expect(fatal(mod.fill_components().has_value()));

    const auto load = [&](const char* filename) {
        return mod.ids.read([&](const auto& ids, auto) {
            return mod.files.read([&](const auto& fs, auto) {
                const auto f = fs.find_file("user", "mestests", filename);
                auto pj = irt::project::load(fs, ids, f);
                expect(fatal(pj.has_value()));
                return std::move(*pj);
            });
        });
    };

    const auto make = [&](const char* filename) {
        irt::project pj;
        mod.ids.read([&](const auto& ids, auto) {
            mod.files.read([&](const auto& fs, auto) {
                const auto f = fs.find_file("user", "mestests", filename);
                for (const auto c : ids) {
                    if (ids.component_file_paths[c].file == f) {
                        expect(fatal(pj.set(ids, fs, c).has_value()));
                        return;
                    }
                }
                expect(fatal(false)) << filename;
            });
        });
        pj.sim.limits.set_bound(0.0, 10.0);
        return pj;
    };

    const auto check_run = [&](irt::project& pj, const irt::model_id id,
                               const double x, const double slope,
                               const double dq = 0.01) {
        expect(fatal(pj.simulation_init(mod).has_value()));
        check_value(pj, id, 0.0, x);
        expect(irt::get_dyn<irt::qss3_integrator>(pj.sim.models.get(id)).dQ == dq);
        run_to_end(pj);
        check_value(pj, id, 10.0, x + slope * 10.0);
    };

    "applies project edits on each initialization"_test = [&] {
        auto pj = make("param-test.irt");
        const auto integrator = find_parameter(pj, { "child-0" });

        check_run(pj, integrator.id, 0.0, 2.0);
        integrator.value.reals[0] = 100.0;
        check_run(pj, integrator.id, 100.0, 2.0);
        integrator.value.reals[0] = 200.0;
        check_run(pj, integrator.id, 200.0, 2.0);
        check_run(pj, integrator.id, 200.0, 2.0);
    };

    "applies saved project parameters and preserves them on save and reopen"_test = [&] {
        {
            auto pj = load("param-test-project.pirt");
            const auto integrator = find_parameter(pj, { "child-0" });
            expect(integrator.value.reals[0] == 200.0);
            expect(pj.sim.parameters[integrator.id].reals[0] == 0.0);
            check_run(pj, integrator.id, 200.0, 2.0);

            integrator.value.set_integrator(100.0, 0.25);
            mod.ids.read([&](const auto& ids, auto) {
                mod.files.read([&](const auto& fs, auto) {
                    expect(fatal(pj.save(fs, ids).has_value()));
                });
            });
        }

        auto pj = load("param-test-project.pirt");
        const auto integrator = find_parameter(pj, { "child-0" });
        expect(integrator.value.reals[0] == 100.0);
        expect(integrator.value.reals[1] == 0.25);
        check_run(pj, integrator.id, 100.0, 2.0, 0.25);
    };

    "restores the initialized parameters from the player's history"_test = [&] {
        auto pj = make("param-test.irt");
        const auto integrator = find_parameter(pj, { "child-0" });
        integrator.value.set_integrator(100.0, 0.25);
        expect(fatal(pj.simulation_init(mod).has_value()));

        irt::simulation_player player(pj.sim);
        expect(fatal(player.start().has_value()));
        expect(fatal(player.advance(std::chrono::seconds(5)).has_value()));
        expect(fatal(player.finished()));
        check_value(pj, integrator.id, 10.0, 120.0);

        integrator.value.reals[0] = 200.0;
        expect(fatal(player.go_to(0).has_value()));
        check_value(pj, integrator.id, 0.0, 100.0);
        expect(pj.sim.parameters[integrator.id].reals[0] == 100.0);
        expect(fatal(player.advance(std::chrono::seconds(5)).has_value()));
        expect(fatal(player.finished()));
        check_value(pj, integrator.id, 10.0, 120.0);
    };

    if (argc != 2) {
        "applies independent parameters to repeated component instances"_test = [&] {
            auto pj = make("pair.irt");
            const auto left = find_parameter(pj, { "left", "child-0" });
            const auto right = find_parameter(pj, { "right", "child-0" });
            left.value.set_integrator(100.0, 0.05);
            right.value.set_integrator(200.0, 0.25);
            find_parameter(pj, { "left", "slope" }).value.set_constant(3.0);

            expect(fatal(pj.simulation_init(mod).has_value()));
            check_value(pj, left.id, 0.0, 100.0);
            check_value(pj, right.id, 0.0, 200.0);
            run_to_end(pj);
            check_value(pj, left.id, 10.0, 130.0);
            check_value(pj, right.id, 10.0, 220.0);
        };

        "uses the structural value of a derived constant"_test = [&] {
            auto pj = make("param-test.irt");
            const auto integrator = find_parameter(pj, { "child-0" });
            const auto slope = find_parameter(pj, { "slope" });
            slope.value.set_constant(99.0);
            slope.value.integers[irt::constant_tag::i_type] = irt::ordinal(
                irt::constant::init_type::incoming_component_all);
            check_run(pj, integrator.id, 0.0, 1.0);
            expect(slope.value.reals[irt::constant_tag::value] == 99.0);
        };

        "applies embedded project parameters and keeps the compiled wrapper id"_test = [&] {
            auto pj = make("wrapper.irt");
            const auto wrapper = find_parameter(pj, { "wrapper" });
            const auto tag = irt::simulation_wrapper_tag::id;
            const auto id = irt::enum_cast<irt::embedded_simulation_id>(
                pj.sim.parameters[wrapper.id].integers[tag]);
            expect(fatal(pj.sim.sims.exists(id)));

            const auto& embedded = pj.sim.sims.get(id);
            const auto mdl = embedded.selections.get<irt::model_id>(
                *embedded.selections.begin());
            expect(embedded.sim.parameters[mdl].reals[irt::qss_integrator_tag::X]
                   == 200.0);

            wrapper.value.integers[tag] = 0;
            expect(fatal(pj.simulation_init(mod).has_value()));
            expect(irt::get_dyn<irt::simulation_wrapper>(pj.sim.models.get(wrapper.id))
                     .sim_id == id);
        };
    }
}
