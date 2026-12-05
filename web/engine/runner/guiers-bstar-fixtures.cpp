#include "guiers-bstar-evidence.hpp"
#include "guiers-model-selection.hpp"

#include <cstdint>
#include <iomanip>
#include <iostream>
#include <filesystem>
#include <rapidjson/document.h>
#include <rapidjson/istreamwrapper.h>
#include <fstream>
#ifdef _WIN32
#define NOMINMAX
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <psapi.h>
#else
#include <sys/resource.h>
#endif

namespace {
using namespace guiers_bstar;
using namespace guiers_selection;
using irt::model_id;
using json = rapidjson::Value;

void check(bool ok, const char* message)
{
    if (!ok) throw std::runtime_error(message);
}

void native(irt::status status, const char* operation)
{
    guiers_anticipation::require_native(status, "ARC_NATIVE", operation);
}

void equal(double actual, double expected, const char* name)
{
    if (std::abs(actual - expected) <= score_tolerance_kg) return;
    std::cerr << name << ' ' << actual << " != " << expected << '\n';
    throw std::runtime_error(name);
}

std::uint64_t peak_resident_bytes()
{
#ifdef _WIN32
    PROCESS_MEMORY_COUNTERS counters{};
    return GetProcessMemoryInfo(GetCurrentProcess(), &counters, sizeof(counters))
        ? counters.PeakWorkingSetSize : 0;
#else
    rusage usage{};
    if (getrusage(RUSAGE_SELF, &usage) != 0) return 0;
#ifdef __APPLE__
    return static_cast<std::uint64_t>(usage.ru_maxrss);
#else
    return static_cast<std::uint64_t>(usage.ru_maxrss) * 1024;
#endif
#endif
}

struct address {
    model_id atom;
    int port;
    bool operator==(const address&) const = default;
};

struct event {
    address output;
    double date;
    unsigned step;
    irt::message value;
};

class lab {
    struct watch {
        address output;
        irt::output_port_id port;
    };
    std::vector<watch> watched;

public:
    irt::modeling modeling;
    irt::project project;
    irt::simulation& sim = project.sim;
    evidence_definition definition;
    irt::component_id root;
    std::array<irt::child_id, 2> occurrences;
    std::vector<event> events;
    unsigned bags = 0, at_date = 0, max_at_date = 0, messages = 0, connections = 0;
    unsigned coupled_models = 0, coupled_links = 0;
    double last_date = -1.;
    clock::duration initialization{};

    explicit lab(unsigned occurrence_count = 1)
    {
        const auto started = clock::now();
        modeling.ids.write([&](auto& ids) {
            definition = make_evidence(ids);
            const auto& evidence_graph = ids.generic_components.get(ids.components[definition.id].id.generic_id);
            coupled_models = static_cast<unsigned>(evidence_graph.children.size());
            coupled_links = static_cast<unsigned>(evidence_graph.connections.size());
            root = ids.alloc_generic_component();
            auto& component = ids.components[root];
            component.name = "GuiersArc";
            auto& graph = ids.generic_components.get(component.id.generic_id);
            for (unsigned i = 0; i < occurrence_count; ++i) {
                occurrences[i] = graph.children.get_id(graph.alloc(definition.id));
                graph.children_names[occurrences[i]] = i == 0 ? "P1" : "P2";
            }
        });
        project.sim.limits.set_bound(0., 20.);
        modeling.ids.read([&](const auto& ids, auto) {
            modeling.files.read([&](const auto& fs, auto) {
                native(project.set(ids, fs, root), "Set project");
            });
        });
        check(sim.grow_models_to(512) && sim.grow_connections_to(1024), "Reserve parent");
        native(project.simulation_init(modeling), "Initialize native project");
        initialization = clock::now() - started;
    }

    address at(unsigned account, endpoint ep) const
    {
        const auto& root = *project.tree_nodes.try_to_get(project.tn_head());
        return {root.children[occurrences[account]].tn->children[ep.atom].mdl, ep.port};
    }

    void connect(address from, address to)
    {
        native(sim.connect(sim.models.get(from.atom), from.port, sim.models.get(to.atom), to.port),
               "Connect fixture interface");
        ++connections;
    }

    void observe(address from)
    {
        if (std::ranges::any_of(watched, [&](const auto& w) { return w.output == from; })) return;
        native(sim.watch(from.atom), "Watch output");
        // Watched unconnected ports are allocated by the first lambda.
        watched.push_back({from, {}});
    }

    void initialize(model_id id)
    {
        native(sim.make_initialize(sim.models.get(id), sim.current_time()), "Deferred initialization");
    }

    address source(double date, double value, unsigned key, unsigned campaign)
    {
        check(date >= sim.current_time() && date <= sim.next_time(), "Fixture must respect the event calendar");
        sim.current_time(date);
        const auto carrier = sim.get_id(sim.alloc<irt::constant>());
        sim.parameters[carrier].set_constant(value, 0.);
        const auto tag = sim.get_id(sim.alloc<irt::event_tag>());
        auto& p = sim.parameters[tag];
        p.init_from(dynamics_type::event_tag);
        p.reals[0] = key;
        p.reals[1] = campaign;
        connect({carrier, 0}, {tag, 0});
        initialize(carrier);
        initialize(tag);
        return {tag, 0};
    }

    void send(address to, double date, double value, unsigned key = 0, unsigned campaign = 0)
    {
        connect(source(date, value, key, campaign), to);
    }

    void step()
    {
        native(sim.run(), "Run native bag");
        if (sim.current_time() != last_date) {
            last_date = sim.current_time();
            at_date = 0;
        }
        max_at_date = std::max(max_at_date, ++at_date);
        check(at_date <= 2000, "Parent micro-step budget");
        ++bags;
        messages += static_cast<unsigned>(sim.active_output_ports.size());
        for (auto& watch : watched) {
            if (watch.port == irt::output_port_id{}) {
                irt::dispatch(sim.models.get(watch.output.atom), [&](auto& dyn) {
                    if constexpr (irt::has_output_port<std::decay_t<decltype(dyn)>>)
                        watch.port = dyn.y[watch.output.port];
                });
            }
            for (irt::sz i = 0; i < sim.active_output_ports.size(); ++i)
                if (sim.active_output_ports[i] == watch.port)
                    events.push_back({watch.output, last_date, at_date, sim.active_output_messages[i]});
        }
    }

    void drain()
    {
        while (sim.next_time() < sim.limits.end()) step();
    }

    std::vector<event> since(std::size_t first, address from) const
    {
        std::vector<event> matches;
        for (auto i = first; i < events.size(); ++i)
            if (events[i].output == from) matches.push_back(events[i]);
        return matches;
    }

    event once(std::size_t first, address from) const
    {
        const auto matches = since(first, from);
        check(matches.size() == 1, "Expected exactly one native publication");
        return matches.front();
    }

    void reset()
    {
        events.clear();
        watched.clear();
        native(project.simulation_copy(modeling), "Restore the native project definition");
        check(sim.grow_models_to(512) && sim.grow_connections_to(1024), "Reserve reset parent");
    }

    void qualify_save(const std::filesystem::path& destination)
    {
        // A modeling edit, exercised on a fresh project loaded from disk.
        const auto directory = destination.parent_path().string();
        const auto folder = destination.filename().string();
        const auto registry = "arc-10e";
        const auto project_file = "GuiersArc.pirt";
        std::filesystem::create_directories(destination);
        modeling.files.write([&](auto& files) {
            const auto reg = files.alloc_registred(registry, 0);
            files.registred_paths.get(reg).path = irt::path{std::string_view(directory)};
            const auto dir = files.alloc_dir(reg);
            files.dir_paths.get(dir).parent = reg;
            files.dir_paths.get(dir).path = folder;
            modeling.ids.write([&](auto& ids) {
                ids.component_file_paths[definition.id].file =
                  files.alloc_file(dir, "GuiersEvidence.irt", irt::file_type::component_file);
                ids.component_file_paths[root].file =
                  files.alloc_file(dir, "GuiersArc.irt", irt::file_type::component_file);
                const auto memory = at(0, definition.snapshot[0]).atom;
                bool edited = false;
                for (const auto param : project.parameters)
                    if (project.parameters.get<model_id>(param) == memory) {
                        project.parameters.get<irt::parameter>(param).reals[0] = 4.25;
                        edited = true;
                    }
                check(edited, "Editable account parameter");
                native(modeling.save(ids, files, definition.id), "Save evidence definition");
                native(modeling.save(ids, files, root), "Save two-instance definition");
                project.project_file = files.alloc_file(dir, project_file, irt::file_type::project_file);
                native(project.save(files, ids), "Save project");
            });
        });

        irt::modeling restored;
        restored.files.write([&](auto& files) {
            const auto reg = files.alloc_registred(registry, 0);
            files.registred_paths.get(reg).path = irt::path{std::string_view(directory)};
        });
        native(restored.fill_components(), "Discover saved components");
        auto loaded = restored.ids.read([&](const auto& ids, auto) {
            return restored.files.read([&](const auto& files, auto) {
                return irt::project::load(files, ids, files.find_file(registry, folder, project_file));
            });
        });
        check(loaded.has_value(), "Reload native project");
        auto& replay = *loaded;
        native(replay.simulation_init(restored), "Initialize reloaded project");
        restored.ids.read([&](const auto& ids, auto) {
            const auto& parent = *replay.tree_nodes.try_to_get(replay.tn_head());
            const auto& root_graph = ids.generic_components.get(ids.components[parent.id].id.generic_id);
            for (const auto* name : {"P1", "P2"}) {
                const auto* occurrence = parent.children[root_graph.find_child(name)].tn;
                const auto& graph = ids.generic_components.get(ids.components[occurrence->id].id.generic_id);
                const auto memory = occurrence->children[graph.find_child("memory0")].mdl;
                const auto pair = occurrence->children[graph.find_child("pair0")].mdl;
                const auto* state = replay.sim.event_states.get(pair);
                check(state && state->temporal.empty(), "Project reload revived a runtime window");
                equal(irt::get_dyn<irt::value_memory>(replay.sim.models.get(memory)).value,
                      std::string_view(name) == "P1" ? 4.25 : 0., "Reloaded instance parameter");
            }
        });
    }
};

class evidence {
    lab& system;
    unsigned account;
    const evidence_definition& d;

public:
    evidence(lab& s, unsigned a) : system(s), account(a), d(s.definition)
    {
        for (unsigned m = 0; m < model_count; ++m)
            for (const auto ep : {d.snapshot[m], d.count[m], d.error[m], d.paired_status[m]})
                system.observe(at(ep));
        system.observe(at(d.selected));
    }

    address at(endpoint ep) const { return system.at(account, ep); }

    void forecast(double date, double finish, const forecasts& values, unsigned area, unsigned cycle)
    {
        system.send(at(d.deadline), date, finish, area, cycle);
        for (unsigned m = 0; m < model_count; ++m)
            if (values[m] && std::isfinite(*values[m]) && *values[m] >= 0.)
                system.send(at(d.forecast[m]), date, *values[m], area, cycle);
    }

    void confirm(double date, unsigned area, unsigned cycle)
    {
        system.send(at(d.confirmation), date, 1., area, cycle);
    }

    void observation(double date, double kg, unsigned area, unsigned cycle)
    {
        check(std::isfinite(kg) && kg >= 0., "Valid recovered mass");
        system.send(at(d.observation), date, kg, area, cycle);
    }

    void request(double date) { system.send(at(d.read), date, 0.); }

    scores snapshot(std::size_t first) const
    {
        scores result;
        std::optional<unsigned> count;
        for (unsigned m = 0; m < model_count; ++m) {
            const auto reads = system.since(first, at(d.snapshot[m]));
            check(reads.size() == 1, "Expected one native MAE snapshot");
            unsigned n = 0;
            const auto seen = system.since(0, at(d.count[m]));
            for (const auto& record : seen)
                if (record.date < reads.front().date ||
                    (record.date == reads.front().date && record.step < reads.front().step))
                    n = static_cast<unsigned>(record.value[0]);
            check(!count || *count == n, "The three common cohorts must have the same count");
            count = n;
            result.totals[m] = reads.front().value[0] * n;
        }
        result.count = *count;
        return result;
    }

    unsigned choose(const scores& history, unsigned current, double date, unsigned cycle)
    {
        const auto challengers = history.challengers(current);
        if (!challengers) return current;
        const auto first = system.events.size();
        for (unsigned m = 0; m < model_count; ++m)
            system.send(at(d.score), date, (*challengers)[m], m, cycle);
        system.send(at(d.seal), date, model_count, 0, cycle);
        system.drain();
        const auto winner = system.once(first, at(d.selected));
        check(winner.value[2] == cycle && winner.value[1] == winner.value[0] &&
              winner.value[0] >= 0. && winner.value[0] < model_count, "Keyed model verdict");
        return static_cast<unsigned>(winner.value[0]);
    }
};

void probe_evidence(const std::filesystem::path& project_directory)
{
    lab system(2);
    evidence first(system, 0), second(system, 1);
    const auto& d = system.definition;
    first.forecast(1., 2., {8., 8., 8.}, 1, 1);
    second.forecast(1., 2., {6., 6., 6.}, 1, 1);
    first.confirm(1., 1, 1);
    second.confirm(1., 1, 1);
    system.drain();
    auto before = system.events.size();
    first.observation(2., 90., 2, 1); // wrong zone
    first.observation(2., 91., 1, 9); // wrong opportunity
    first.observation(2., 0., 1, 1);  // legitimate zero return
    first.request(2.);
    second.request(2.);
    system.drain();
    check(first.snapshot(before).count == 0 && second.snapshot(before).count == 0,
          "A same-date observation cannot change a snapshot already taken");
    const auto paired = system.since(before, first.at(d.paired_status[0]));
    check(paired.size() == 3 && std::count_if(paired.begin(), paired.end(),
          [](const auto& e) { return e.value[0] == 1 && e.value[1] == 1 && e.value[2] == 1; }) == 1,
          "Only the matching cycle was paired");
    check(std::ranges::all_of(paired, [](const auto& e) { return e.date == 2.; }), "Pairing date");
    first.forecast(3., 4., {8., std::nullopt, 7.2}, 1, 2);
    first.confirm(3., 1, 2);
    system.drain();
    first.observation(4., 1.6, 1, 2);
    second.observation(4., 6., 1, 1); // correct key, after its deadline
    system.drain();
    before = system.events.size();
    first.request(5.);
    second.request(5.);
    system.drain();
    const auto a = first.snapshot(before);
    check(a.count == 1 && second.snapshot(before).count == 0, "Common admission and account isolation");
    for (unsigned m = 0; m < model_count; ++m) equal(*a.means()[m], 8., "Zero return MAE");
    std::cout << "ARC2 ARC8 same-date snapshot, wrong key, late return, missing forecast and zero passed\n";

    system.reset();
    evidence reset_instance(system, 0);
    reset_instance.request(1.);
    system.drain();
    const auto reset = reset_instance.snapshot(0);
    check(reset.count == 0 && std::ranges::all_of(reset.totals, [](double v) { return v == 0.; }),
          "Project reset retained history");
    std::cout << "ARC9 two native occurrences and reinitialization passed\n";
    system.qualify_save(project_directory);
    std::cout << "ARC9 saved definition, edited parameter and clean native project reload passed\n";
}

void probe_duplicate_return()
{
    lab system;
    evidence metrics(system, 0);
    metrics.forecast(1., 2., {8., 8., 8.}, 1, 1);
    metrics.confirm(1., 1, 1);
    system.drain();
    metrics.observation(2., 1., 1, 1);
    system.drain();
    metrics.observation(3., 1., 1, 1);
    bool rejected = false;
    try {
        system.drain();
    } catch (const run_error&) {
        rejected = true;
    }
    check(rejected, "The native coordinator must reject a replay of a verified return");
    std::cout << "ARC7 duplicate return rejected by the parent coordinator\n";
}

void fixture(const json& input)
{
    lab system;
    evidence metrics(system, 0);
    std::array zones{zone(input["q"][0].GetDouble(), {input["eta"][0].GetDouble(), "SEL"}, "SEL"),
                     zone(input["q"][1].GetDouble(), {input["eta"][1].GetDouble(), "SEL"}, "SEL")};
    unsigned active = input["initialModel"].GetUint();
    unsigned cycle_id = 0, children = 0, child_calls = 0, completed_observations = 0;
    const auto gamma = input["gamma"].GetDouble();
    const auto fixed = input["fixed"].GetBool();
    bool exchange = false;
    clock::duration adaptation{}, action_selection{}, observation_read{}, deferred{};
    const auto state = [&] { return guiers_selection::snapshot{zones[0].beliefs, zones[1].beliefs}; };
    const auto& id = input["id"];
    for (const auto& op : input["opportunities"].GetArray()) {
        ++cycle_id;
        const auto date = op["date"].GetDouble();
        auto start = clock::now();
        const auto first = system.events.size();
        metrics.request(date);
        system.drain();
        const auto history = metrics.snapshot(first);
        observation_read += clock::now() - start;
        check(history.count == completed_observations, "Prior complete observations");
        const auto compare_means = [&](const scores& performance, const json& expected) {
            const auto means = performance.means();
            for (unsigned m = 0; m < model_count; ++m) {
                check(means[m].has_value() == !expected[m].IsNull(), "MAE availability");
                if (means[m]) equal(*means[m], expected[m].GetDouble(), "MAE");
            }
        };
        compare_means(history, op["before"]);
        start = clock::now();
        if (!fixed) active = metrics.choose(history, active, date, cycle_id);
        adaptation += clock::now() - start;
        check(active == op["model"].GetUint(), "Model differs from the 10D oracle");
        if (exchange) exchange_stocks(zones[0].beliefs[2], zones[1].beliefs[2], gamma);
        const auto before = state();
        if (op.HasMember("state"))
            for (unsigned i = 0; i < 2; ++i)
                for (unsigned m = 0; m < model_count; ++m)
                    equal(before[i][m], op["state"][i][m].GetDouble(), "Current representation");

        plan p;
        p.horizon = op["steps"].Size();
        p.requested_horizon = 2;
        p.mixed = p.experimental = true;
        p.model = static_cast<representation>(active);
        p.persistent = p.depletion();
        if (p.model == representation::redistribution) p.exchange = redistribution{gamma, "SEL"};
        p.order = p.horizon == 2 ? std::vector<unsigned>(mixed_order.begin(), mixed_order.end()) :
                                  std::vector<unsigned>(repeated_order.begin(), repeated_order.end());
        p.budget = input["budget"].GetUint();
        for (unsigned i = 0; i < zones.size(); ++i) p.fractions[i] = zones[i].catch_fraction;
        for (unsigned i = 0; i < p.horizon; ++i)
            for (unsigned a = 0; a < 3; ++a) {
                const auto& t = op["steps"][i][a];
                p.schedules[a][i] = {t[0].GetDouble(), t[1].GetDouble(), t[2].GetDouble(),
                    t[3].GetDouble(), t[4].GetDouble(), t[5].GetDouble(), t[6].GetDouble(),
                    t[7].GetBool(), t[8].GetBool()};
            }
        experiment prospective(system.sim, p);
        system.connect({prospective.init, 0}, {prospective.wrapper, 0});
        system.connect({prospective.run, 0}, {prospective.wrapper, 1});
        for (unsigned i = 0; i < 2; ++i)
            system.connect({prospective.inputs[i], 0}, {prospective.wrapper, int(i + 3)});
        const address completion{prospective.wrapper, int(prospective.completion_port)};
        for (auto e : {address{prospective.init, 0}, address{prospective.run, 0}, completion}) system.observe(e);
        start = clock::now();
        for (const auto model : {prospective.wrapper, prospective.init, prospective.run,
                                 prospective.inputs[0], prospective.inputs[1]}) system.initialize(model);
        deferred += clock::now() - start;
        auto mark = system.events.size();
        const std::array stock{before[0][active], before[1][active]};
        check(prospective.request(system.sim, {zones[0].predict(active), zones[1].predict(active)},
              system.at_date, stock), "Prospective request");
        system.drain();
        prospective.init_step = system.once(mark, {prospective.init, 0}).step;
        mark = system.events.size();
        native(system.sim.send_value(prospective.run, 0.), "Run wrapper");
        system.drain();
        prospective.run_step = system.once(mark, {prospective.run, 0}).step;
        const auto done = system.once(mark, completion);
        const auto action = prospective.complete(system.sim, done.value, op["cash"].GetDouble(), false, done.step);
        const auto& wrapper = irt::get_dyn<irt::simulation_wrapper>(system.sim.models.get(prospective.wrapper));
        const auto& resource = system.sim.sims.get(wrapper.sim_id);
        std::set<const irt::simulation*> instances;
        for (const auto child_id : resource.embedded_sims) {
            const auto& child = resource.embedded_sims.get<irt::simulation>(child_id);
            check(instances.insert(&child).second, "Each program owns an independent child");
            auto factor = resource.factors.begin();
            ++factor; // skip the program code
            for (const auto quantity : stock) {
                const auto model = resource.factors.get<model_id>(*factor++);
                equal(child.parameters[model].reals[0], quantity, "Independent copy of the active representation");
            }
        }
        check(instances.size() == p.order.size(), "Complete wrapper cohort");
        action_selection += prospective.selection;
        check(done.date == date && state() == before, "Speculation must stay on copies and zero physical time");
        check(action == op["action"].GetUint(), "Action differs from the 10D oracle");
        check(bool(prospective.fallback()) == input["failure"].GetBool(), "Fallback differs");
        if (op.HasMember("program"))
            check(prospective.selected_program() && p.name(*prospective.selected_program()) ==
                  std::string_view(op["program"].GetString()), "Selected program differs");
        children += static_cast<unsigned>(p.order.size());
        unsigned calls = 0;
        for (unsigned program : p.order) {
            const auto& result = prospective.results()[program];
            calls += result.calls;
            check(result.calls <= p.budget, "Child budget");
            if (!op.HasMember("candidates")) continue;
            const auto& reference = op["candidates"][result.scenario];
            check(p.name(program) == std::string_view(reference["program"].GetString()), "Independent program identity");
            if (input["failure"].GetBool()) {
                check(result.status == outcome::budget_exceeded, "Forced failure must retain child status");
                continue;
            }
            check(result.status == outcome::success && result.admissible == reference["admissible"].GetBool(),
                  "Cohort status or admission");
            equal(result.cash, reference["cashAfter"].GetDouble(), "Prospective cash");
            equal(result.gain, reference["gain"].GetDouble(), "Prospective gain");
            for (unsigned i = 0; i < p.horizon; ++i)
                equal(result.cycles[i].kg, reference["cycles"][i]["captureKg"].GetDouble(), "Child capture");
        }
        check(calls <= p.campaign_budget(), "Cohort budget");
        child_calls += calls;

        forecasts predicted;
        const auto finish = p.schedules[action][0].return_day;
        if (action) {
            for (unsigned m = 0; m < model_count; ++m)
                predicted[m] = zones[action - 1].predict(m);
            if (op.HasMember("prediction"))
                for (unsigned m = 0; m < model_count; ++m)
                    equal(*predicted[m], op["prediction"][m].GetDouble(), "Prediction before departure");
            metrics.forecast(date, finish, predicted, action, cycle_id);
            system.drain();
        }
        // The reference adapter consumes one tagged verdict. Only an external
        // confirmation will open an observation window for a fishing cycle.
        const auto emitted = system.source(date, action, action, cycle_id);
        system.observe(emitted);
        mark = system.events.size();
        system.drain();
        const auto decision = system.once(mark, emitted);
        check(decision.date == date && decision.step > done.step && decision.value[2] == cycle_id,
              "Publication must follow the completed campaign");
        std::cout << id.GetString() << " cycle=" << cycle_id << " date=" << date
                  << " model=" << representation_names[active] << " action=" << actions[action]
                  << " count=" << history.count << " children=" << p.order.size()
                  << " calls=" << calls << " bags=" << decision.step << " fallback="
                  << (prospective.fallback() ? prospective.fallback() : "none") << '\n';
        exchange = !action && !prospective.fallback();
        if (op["confirmed"].GetBool()) {
            check(action != 0, "Base cannot confirm a fishing cycle");
            metrics.confirm(date, action, cycle_id);
            system.drain();
        }
        if (op["observed"].IsNull()) continue;
        check(op["confirmed"].GetBool(), "A return needs an execution confirmation");
        mark = system.events.size();
        const auto kg = op["observed"].GetDouble();
        metrics.observation(finish, kg, action, cycle_id);
        system.drain();
        for (unsigned m = 0; m < model_count; ++m) {
            const auto paired = system.once(mark, metrics.at(system.definition.paired_status[m]));
            check(paired.date == finish && paired.value[0] == 1. &&
                  paired.value[1] == action && paired.value[2] == cycle_id, "Completed cycle identity");
            const auto ae = system.once(mark, metrics.at(system.definition.error[m]));
            equal(ae.value[0], std::abs(kg - *predicted[m]), "Absolute error");
        }
        zones[action - 1].complete();
        exchange = true;
        ++completed_observations;
        mark = system.events.size();
        metrics.request(finish);
        system.drain();
        compare_means(metrics.snapshot(mark), op["after"]);
    }
    check(children <= input["maxChildren"].GetUint() && child_calls <= input["maxChildCalls"].GetUint(),
          "Fixture child budget");
    const auto elapsed = [](auto duration) { return std::chrono::duration<double, std::milli>(duration).count(); };
    std::cout << id.GetString() << " measure_ms init=" << elapsed(system.initialization)
              << " deferred=" << elapsed(deferred) << " read=" << elapsed(observation_read)
              << " model=" << elapsed(adaptation) << " action=" << elapsed(action_selection)
              << " models=" << system.sim.models.size() << " adapter_links=" << system.connections
              << " coupled_models=" << system.coupled_models << " coupled_links=" << system.coupled_links
              << " outputs=" << system.messages << " bags=" << system.bags
              << " max_bags_at_date=" << system.max_at_date << " children=" << children << " calls=" << child_calls
              << " recorded_events=" << system.events.size() << " peak_resident_bytes=" << peak_resident_bytes()
              << '\n';
}
}

int main(int argc, char** argv)
{
    try {
        check(argc == 3, "Expected a JSON fixture path and a project directory");
        std::cout << std::setprecision(17);
        std::ifstream file(argv[1]);
        check(file.is_open(), "Open fixture");
        rapidjson::IStreamWrapper stream(file);
        rapidjson::Document input;
        input.ParseStream(stream);
        check(!input.HasParseError() && input.IsArray(), "Invalid fixture document");
        probe_evidence(argv[2]);
        probe_duplicate_return();
        for (const auto& value : input.GetArray()) fixture(value);
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
