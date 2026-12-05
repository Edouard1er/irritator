#include "guiers-bstar-autonomy.hpp"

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
    clock::time_point recorded;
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
    std::optional<autonomy_definition> autonomy;
    irt::component_id root;
    std::array<irt::child_id, 2> occurrences;
    std::vector<event> events;
    unsigned bags = 0, at_date = 0, max_at_date = 0, messages = 0, connections = 0;
    unsigned coupled_models = 0, coupled_links = 0;
    double last_date = -1.;
    clock::duration initialization{};

    explicit lab(unsigned occurrence_count = 1, std::optional<unsigned> initial = {},
                 bool fixed = false, std::array<unsigned, representations> delivery_steps = {})
    {
        const auto started = clock::now();
        modeling.ids.write([&](auto& ids) {
            if (initial) autonomy = make_autonomy(ids, *initial, fixed, delivery_steps);
            definition = autonomy ? autonomy->evidence : make_evidence(ids);
            const auto& evidence_graph = ids.generic_components.get(ids.components[definition.id].id.generic_id);
            coupled_models = static_cast<unsigned>(evidence_graph.children.size());
            coupled_links = static_cast<unsigned>(evidence_graph.connections.size());
            root = ids.alloc_generic_component();
            auto& component = ids.components[root];
            component.name = autonomy ? "GuiersAutonomyLab" : "GuiersArc";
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
        check(sim.grow_models_to(1024) && sim.grow_connections_to(2048), "Reserve parent");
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
                    events.push_back({watch.output, last_date, at_date, sim.active_output_messages[i], clock::now()});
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
        const auto registry = autonomy ? "arc-10e-1" : "arc-10e";
        const auto project_file = autonomy ? "GuiersAutonomyLab.pirt" : "GuiersArc.pirt";
        const auto definition_file = autonomy ? "GuiersAutonomy.irt" : "GuiersEvidence.irt";
        const auto root_file = autonomy ? "GuiersAutonomyLab.irt" : "GuiersArc.irt";
        std::filesystem::create_directories(destination);
        modeling.files.write([&](auto& files) {
            const auto reg = files.alloc_registred(registry, 0);
            files.registred_paths.get(reg).path = irt::path{std::string_view(directory)};
            const auto dir = files.alloc_dir(reg);
            files.dir_paths.get(dir).parent = reg;
            files.dir_paths.get(dir).path = folder;
            modeling.ids.write([&](auto& ids) {
                ids.component_file_paths[definition.id].file =
                  files.alloc_file(dir, definition_file, irt::file_type::component_file);
                ids.component_file_paths[root].file =
                  files.alloc_file(dir, root_file, irt::file_type::component_file);
                const auto memory = at(0, autonomy ? autonomy->current : definition.snapshot[0]).atom;
                const auto override_value = autonomy ? 2. : 4.25;
                bool edited = false;
                for (const auto param : project.parameters)
                    if (project.parameters.get<model_id>(param) == memory) {
                        project.parameters.get<irt::parameter>(param).reals[0] = override_value;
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
        std::array<std::vector<address>, 2> restored_inputs;
        std::array<address, 2> restored_outputs{};
        restored.ids.read([&](const auto& ids, auto) {
            const auto& parent = *replay.tree_nodes.try_to_get(replay.tn_head());
            const auto& root_graph = ids.generic_components.get(ids.components[parent.id].id.generic_id);
            unsigned account = 0;
            for (const auto* name : {"P1", "P2"}) {
                const auto* occurrence = parent.children[root_graph.find_child(name)].tn;
                const auto& comp = ids.components[occurrence->id];
                const auto& graph = ids.generic_components.get(comp.id.generic_id);
                const auto memory_name = autonomy ? "currentModel" : "memory0";
                const auto memory = occurrence->children[graph.find_child(memory_name)].mdl;
                const auto pair = occurrence->children[graph.find_child("pair0")].mdl;
                const auto* state = replay.sim.event_states.get(pair);
                check(state && state->temporal.empty(), "Project reload revived a runtime window");
                const auto definition_value = autonomy ? 1. : 0.;
                equal(graph.children_parameters[graph.find_child(memory_name)].reals[0],
                      definition_value, "Reloaded definition parameter");
                equal(irt::get_dyn<irt::value_memory>(replay.sim.models.get(memory)).value,
                      std::string_view(name) == "P1" ? (autonomy ? 2. : 4.25) : definition_value,
                      "Reloaded instance parameter");
                if (autonomy) {
                    for (const auto& link : graph.input_connections)
                        if (link.x == comp.get_x("opp"))
                            restored_inputs[account].push_back({occurrence->children[link.dst].mdl, link.port.model});
                    for (const auto& link : graph.output_connections)
                        if (link.y == comp.get_y("model"))
                            restored_outputs[account] = {occurrence->children[link.src].mdl, link.port.model};
                }
                ++account;
            }
        });
        if (autonomy) {
            auto& restored_sim = replay.sim;
            check(restored_sim.grow_models_to(512) && restored_sim.grow_connections_to(1024), "Reserve reload probe");
            const auto stimulus = restored_sim.get_id(restored_sim.alloc<irt::constant>());
            restored_sim.parameters[stimulus].set_constant(1., 1.);
            for (unsigned a = 0; a < restored_inputs.size(); ++a) {
                check(restored_inputs[a].size() == 2, "Reloaded opportunity couplings");
                for (const auto to : restored_inputs[a])
                    native(restored_sim.connect(restored_sim.models.get(stimulus), 0,
                           restored_sim.models.get(to.atom), to.port), "Connect reloaded opportunity");
                native(restored_sim.watch(restored_outputs[a].atom), "Watch reloaded verdict");
            }
            native(restored_sim.make_initialize(restored_sim.models.get(stimulus), restored_sim.current_time()),
                   "Initialize a reloaded project stimulus");
            std::array<unsigned, 2> verdicts{};
            while (restored_sim.next_time() < restored_sim.limits.end()) {
                native(restored_sim.run(), "Run reloaded project");
                for (unsigned a = 0; a < verdicts.size(); ++a) {
                    const auto ep = restored_outputs[a];
                    const auto port = irt::get_dyn<irt::candidate_select>(restored_sim.models.get(ep.atom)).y[ep.port];
                    for (irt::sz i = 0; i < restored_sim.active_output_ports.size(); ++i)
                        if (restored_sim.active_output_ports[i] == port) {
                            const auto& value = restored_sim.active_output_messages[i];
                            check(restored_sim.current_time() == 1. && value[0] == double(2 - a) &&
                                  value[1] == value[0] && value[2] == 1., "Reloaded verdict and identities");
                            ++verdicts[a];
                        }
                }
            }
            check(verdicts == std::array{1u, 1u}, "One reloaded verdict per occurrence");
        }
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
        if (system.autonomy)
            for (const auto ep : d.forecast) system.observe(at(ep));
        system.observe(at(d.selected));
    }

    address at(endpoint ep) const { return system.at(account, ep); }

    void forecast(double date, double finish, const forecasts& values, unsigned area, unsigned cycle)
    {
        system.send(at(d.deadline), date, finish, area, cycle);
        for (unsigned m = 0; m < model_count; ++m)
            if (values[m] && (system.autonomy || (std::isfinite(*values[m]) && *values[m] >= 0.)))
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

class autonomous_selection {
    lab& system;
    unsigned account;
    const autonomy_definition& d;

public:
    autonomous_selection(lab& system_, unsigned account_)
        : system(system_), account(account_), d(*system.autonomy)
    {
        for (const auto ep : d.snapshot) system.observe(at(ep));
        for (const auto ep : {d.evidence.selected, d.committed, d.settled, d.requested})
            system.observe(at(ep));
    }

    address at(endpoint ep) const { return system.at(account, ep); }

    void request(double date, unsigned opportunity)
    {
        const auto tagged = system.source(date, opportunity, 0, opportunity);
        system.connect(tagged, at(d.opportunity));
        system.connect(tagged, at({d.opportunity.atom, 2}));
    }

    void wait_for(double date, unsigned opportunity, unsigned zone, unsigned previous)
    {
        system.send(at(d.wait), date, opportunity, zone, previous);
    }

    unsigned verify(std::string_view name, std::size_t mark, unsigned opportunity,
                    const scores& reference, unsigned current, bool fixed = false) const
    {
        const auto request = system.once(mark, at(d.requested));
        const auto verdict = system.once(mark, at(d.evidence.selected));
        check(request.value[0] == opportunity && verdict.value[1] == verdict.value[0] && verdict.value[2] == opportunity &&
              verdict.date == request.date && verdict.step > request.step, "Keyed autonomous verdict");
        std::cout << name << " account=" << account << " opportunity=" << opportunity
                  << " date=" << verdict.date << " request=" << request.step
                  << " verdict=" << verdict.step << " model=" << verdict.value[0] << " used=";
        const auto means = reference.means();
        unsigned snapshot_step = 0;
        for (unsigned i = 0; i < d.snapshot.size(); ++i) {
            const auto used = system.once(mark, at(d.snapshot[i]));
            check(used.value[1] == 0. && used.value[2] == opportunity && used.date == verdict.date &&
                  used.step > request.step && used.step < verdict.step, "Autonomous snapshot identity");
            check(!snapshot_step || used.step == snapshot_step, "One native snapshot publication bag");
            snapshot_step = used.step;
            if (i == representations)
                check(used.value[0] == reference.count, "Autonomous snapshot count");
            else
                equal(used.value[0], means[i].value_or(0.), "Autonomous snapshot MAE");
            std::cout << (i ? "/" : "") << used.value[0] << '@' << used.step;
        }
        std::cout << '\n';
        auto expected = current;
        if (!fixed)
            if (const auto ranked = reference.challengers(current))
                expected = static_cast<unsigned>(std::ranges::min_element(*ranked) - ranked->begin());
        check(verdict.value[0] == expected, "Native verdict differs from scores::challengers");
        return static_cast<unsigned>(verdict.value[0]);
    }
};

// The adapter binds three prototypes and supplies domain values on their
// inputs. Every edge that can execute a child starts at the native verdict.
class prospective_branch {
    lab& system;
    unsigned model;
    std::array<address, 2> stocks;

public:
    plan configuration;
    experiment prospective;
    address ready, init, run, completion;

    prospective_branch(lab& owner, address verdict, const plan& spec, double date, unsigned opportunity)
        : system(owner), model(static_cast<unsigned>(spec.model)), configuration(spec),
          prospective(owner.sim, configuration, experiment::transport::sealed)
    {
        std::vector<model_id> atoms;
        const auto numeric = [&](int op, int mask, double value = 0., int identity = -1,
                                 bool automatic = true) {
            const auto node = system.sim.get_id(system.sim.alloc<irt::event_operator>());
            atoms.push_back(node);
            auto& p = system.sim.parameters[node];
            p.init_from(dynamics_type::event_operator);
            p.integers[0] = op;
            p.integers[1] = mask;
            p.integers[2] = automatic;
            p.reals[automatic ? 1 : 0] = value;
            p.reals[3] = identity + 1;
            return address{node, 0};
        };
        const auto branch = numeric(9, 1, model);
        const auto authorized = numeric(13, 3);
        const auto active = numeric(4, 3);
        system.connect(verdict, branch);
        system.connect(branch, authorized);
        system.connect(authorized, active);
        system.connect(authorized, {active.atom, 1}); // false stays on the diagnostic port

        constexpr int plan_port = factors + 2;
        const auto payload = [&](address trigger, double value, int key, int port) {
            const auto field = numeric(0, 0, value, key, false);
            system.connect(trigger, {field.atom, 2});
            system.connect(field, {prospective.wrapper, port});
            return field;
        };
        for (unsigned i = 0; i < configuration.order.size(); ++i)
            payload(active, configuration.order[i], i, 2);
        payload(active, model + 1, 0, plan_port);
        payload(active, 1., 1, plan_port);
        payload(active, prospective.resource(system.sim).sim.limits.end(), 2, plan_port);
        payload(active, double(configuration.order.size()), 5, plan_port);

        // The state values arrive with their own campaign tags. Only values
        // under the chosen campaign can release the seal.
        const auto complete_state = numeric(0, 3);
        for (unsigned i = 0; i < stocks.size(); ++i) {
            stocks[i] = numeric(0, 3, 0., 0);
            system.connect(active, {stocks[i].atom, 1});
            system.connect(stocks[i], {prospective.wrapper, int(i + 3)});
            system.connect(stocks[i], {complete_state.atom, int(i)});
        }
        payload(complete_state, 0., 3, plan_port);

        completion = {prospective.wrapper, int(prospective.completion_port)};
        ready = {prospective.wrapper, completion.port + 1};
        init = payload(ready, 0., 0, 0);
        run = payload(init, 0., 0, 1);
        for (const auto ep : {ready, init, run, completion}) system.observe(ep);
        for (const auto node : atoms) system.initialize(node);
        system.initialize(prospective.wrapper);
        check(prospective.resource(system.sim).embedded_sims.empty(), "Sealed plan allocated children before a run");
        system.send({authorized.atom, 1}, date, 1., model, opportunity);
    }

    void state(double date, unsigned campaign, unsigned zone, double value)
    {
        system.send(stocks[zone], date, value, model, campaign);
    }

    void inactive(std::size_t mark) const
    {
        for (const auto ep : {ready, init, run, completion})
            check(system.since(mark, ep).empty(), "Inactive prospective branch emitted a command or result");
        const auto& resource = prospective.resource(system.sim);
        check(resource.embedded_sims.empty() && resource.dynamic_frames.empty() && !resource.campaign_run_calls,
              "Inactive prospective branch consumed the plan or executed a child");
    }
};

void autonomous_fixtures(const std::filesystem::path& project_directory)
{
    const auto selection = [](std::string_view name, unsigned initial, const forecasts& preds,
                              unsigned expected, std::array<unsigned, representations> delivery = {}) {
        lab system(1, initial, false, delivery);
        evidence metrics(system, 0);
        autonomous_selection selector(system, 0);
        const auto& d = *system.autonomy;
        for (unsigned i = 0; i < representations; ++i) system.observe(selector.at(d.delivery[i]));
        scores oracle;
        metrics.forecast(1., 2., {0., 0., 0.}, 1, 1);
        metrics.confirm(1., 1, 1);
        system.drain();
        metrics.observation(2., 0., 1, 1);
        system.drain();
        check(oracle.observe({0., 0., 0.}, 0.).has_value(), "First oracle row");
        metrics.forecast(3., 4., preds, 2, 2);
        metrics.confirm(3., 2, 2);
        system.drain();
        const auto mark = system.events.size();
        metrics.observation(4., 0., 2, 2);
        selector.wait_for(4., 3, 2, 2);
        system.drain();
        oracle.observe(preds, 0.);
        check(selector.verify(name, mark, 3, oracle, initial) == expected, "Fixture verdict");
        const auto settled = system.once(mark, selector.at(d.settled));
        const auto request = system.once(mark, selector.at(d.requested));
        check(settled.date == request.date && settled.step < request.step &&
              settled.value[1] == 2. && settled.value[2] == 2., "Native publication barrier");
        std::cout << name << " settled=" << settled.step << " zone=" << settled.value[1]
                  << " previous=" << settled.value[2] << " bags=" << system.bags
                  << " max_bags_at_date=" << system.max_at_date << '\n';
        if (name.starts_with("AUT7")) {
            std::array<unsigned, representations> arrivals{};
            for (unsigned i = 0; i < representations; ++i)
                arrivals[i] = system.once(mark, selector.at(d.delivery[i])).step;
            const auto first_arrival = *std::ranges::min_element(arrivals);
            for (unsigned i = 0; i < representations; ++i)
                check(arrivals[i] - first_arrival == delivery[i], "Permuted native MAE publications");
            std::cout << name << " MAE arrival=" << arrivals[0] << '/' << arrivals[1] << '/' << arrivals[2] << '\n';
        }
    };
    selection("AUT4", 2, {10., 10., 10.}, 2);
    const double tolerance = score_tolerance_kg;
    selection("AUT5-under", 2, {0., 2., 2. * std::nextafter(tolerance, 0.)}, 2);
    selection("AUT5-equal", 2, {0., 2., 2. * tolerance}, 2);
    selection("AUT5-over", 2, {0., 2., 2. * std::nextafter(tolerance, 1.)}, 0);
    selection("AUT6", 2, {2. * tolerance, 0., 2.}, 0);
    // A pairwise tolerance reduction can drift across this band; the global minimum is M2.
    selection("AUT6-chain", 0, {3. * tolerance, 1.5 * tolerance, 0.}, 1);
    std::array<unsigned, representations> delays{0, 1, 2};
    do {
        const auto label = "AUT7-" + std::to_string(delays[0]) + std::to_string(delays[1]) +
                           std::to_string(delays[2]);
        selection(label, 2, {2. * tolerance, 0., 2.}, 0, delays);
    } while (std::next_permutation(delays.begin(), delays.end()));
    selection("AUT8-missing", 2, {0., std::nullopt, 2.}, 2);
    selection("AUT8-negative", 2, {0., -1., 2.}, 2);

    lab system(2, 1);
    evidence metrics(system, 0), independent(system, 1);
    autonomous_selection first(system, 0), second(system, 1);
    scores oracle;
    first.request(1., 1);
    system.drain();
    check(first.verify("AUT0", 0, 1, oracle, 1) == 1, "Keep configured initial model");
    metrics.forecast(1., 2., {8., 8., 8.}, 1, 1);
    metrics.confirm(1., 1, 1);
    independent.forecast(1., 2., {6., 6., 6.}, 1, 1);
    independent.confirm(1., 1, 1);
    system.drain();
    auto mark = system.events.size();
    metrics.observation(2., 8., 1, 1);
    first.wait_for(2., 2, 1, 1);
    system.drain();
    oracle.observe({8., 8., 8.}, 8.);
    first.verify("AUT1", mark, 2, oracle, 1);
    metrics.forecast(2., 4., {8., 1.6, 7.2}, 1, 2);
    metrics.confirm(2., 1, 2);
    system.drain();
    mark = system.events.size();
    first.request(4., 3);
    metrics.observation(4., 7.2, 1, 2);
    second.request(4., 3);
    system.drain();
    first.verify("AUT9-before", mark, 3, oracle, 1);
    second.verify("AUT10-independent", mark, 3, {}, 1);
    const auto& d = *system.autonomy;
    const auto commit = system.once(mark, first.at(d.committed));
    check(system.once(mark, first.at(d.snapshot.back())).step < commit.step &&
          commit.value[1] == 1. && commit.value[2] == 2., "Prepublication read and commit identity");
    std::cout << "AUT9 commit=" << commit.step << " date=" << commit.date << '\n';
    mark = system.events.size();
    first.request(4., 4);
    system.drain();
    oracle.observe({8., 1.6, 7.2}, 7.2);
    check(first.verify("AUT9-after", mark, 4, oracle, 1) == 2, "Postpublication verdict");
    first.request(4., 4);
    bool rejected = false;
    try { system.drain(); } catch (const run_error&) { rejected = true; }
    check(rejected, "Replayed opportunity must fail before publishing another verdict");
    std::cout << "AUT duplicate opportunity rejected\n";
    system.reset();
    autonomous_selection reinitialized(system, 0);
    reinitialized.request(1., 1);
    system.drain();
    reinitialized.verify("AUT0-reinitialized", 0, 1, {}, 1);
    system.qualify_save(project_directory);
    std::cout << "AUT native project reload: definition M1, occurrence P1 M2, occurrence P2 M1\n";
}

void fixture(const json& input, bool autonomous = false)
{
    const auto initial = input["initialModel"].GetUint();
    const auto fixed = input["fixed"].GetBool();
    lab system(1, autonomous ? std::optional{initial} : std::nullopt, fixed);
    evidence metrics(system, 0);
    std::optional<autonomous_selection> selector;
    if (autonomous) selector.emplace(system, 0);
    std::array zones{zone(input["q"][0].GetDouble(), {input["eta"][0].GetDouble(), "SEL"}, "SEL"),
                     zone(input["q"][1].GetDouble(), {input["eta"][1].GetDouble(), "SEL"}, "SEL")};
    unsigned active = initial;
    unsigned cycle_id = 0, children = 0, child_calls = 0, completed_observations = 0;
    const auto gamma = input["gamma"].GetDouble();
    bool exchange = false;
    clock::duration adaptation{}, action_selection{}, observation_read{}, deferred{};
    clock::duration construction{}, execution{};
    unsigned prototypes = 0, prototype_models = 0;
    const auto state = [&] { return guiers_selection::snapshot{zones[0].beliefs, zones[1].beliefs}; };
    const auto& id = input["id"];
    for (const auto& op : input["opportunities"].GetArray()) {
        ++cycle_id;
        const auto date = op["date"].GetDouble();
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
        const auto for_model = [&](unsigned model) {
            auto spec = p;
            spec.model = static_cast<representation>(model);
            spec.persistent = spec.depletion();
            if (spec.model == representation::redistribution) spec.exchange = redistribution{gamma, "SEL"};
            return spec;
        };
        std::array<std::optional<prospective_branch>, model_count> branches;
        const auto first = system.events.size();
        auto start = clock::now();
        if (selector) {
            const auto verdict = selector->at(system.definition.selected);
            for (unsigned model = 0; model < model_count; ++model) {
                branches[model].emplace(system, verdict, for_model(model), date, cycle_id);
                ++prototypes;
                prototype_models += branches[model]->prospective.child_models;
                for (unsigned zone = 0; zone < before.size(); ++zone)
                    branches[model]->state(date, cycle_id, zone, before[zone][model]);
            }
            selector->request(date, cycle_id);
        }
        construction += clock::now() - start;

        start = clock::now();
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
        const std::string_view case_id = id.GetString();
        const auto selection_id = case_id == "ARC3-SEL3-synthetique" ? "AUT2-SEL3" :
                                  case_id == "ARC3-SEL4-synthetique" ? "AUT3-SEL4" : case_id;
        if (selector) {
            active = selector->verify(selection_id, first, cycle_id, history, active, fixed);
            const auto verdict = system.once(first, selector->at(system.definition.selected));
            const auto request = system.once(first, selector->at(system.autonomy->requested));
            adaptation += verdict.recorded - request.recorded;
        } else if (!fixed) {
            active = metrics.choose(history, active, date, cycle_id);
            adaptation += clock::now() - start;
        }
        check(active == op["model"].GetUint(), "Model differs from the 10D oracle");
        p = for_model(active);
        std::optional<experiment> historical;
        if (!selector) historical.emplace(system.sim, p);
        auto& prospective = selector ? branches[active]->prospective : *historical;
        const std::array stock{before[0][active], before[1][active]};
        const std::array estimates{zones[0].predict(active), zones[1].predict(active)};
        event done;
        auto mark = system.events.size();
        if (selector) {
            for (unsigned model = 0; model < model_count; ++model)
                if (model != active) branches[model]->inactive(first);
            const auto& chosen = *branches[active];
            const auto verdict = system.once(first, selector->at(system.definition.selected));
            const auto ready = system.once(first, chosen.ready);
            const auto init = system.once(first, chosen.init);
            const auto run = system.once(first, chosen.run);
            done = system.once(first, chosen.completion);
            check(ready.date == date && ready.step > verdict.step && init.step > ready.step &&
                  ready.value[0] == double(p.order.size()) && ready.value[1] == active + 1 &&
                  ready.value[2] == cycle_id && init.value[2] == cycle_id && run.value[2] == cycle_id,
                  "Verdict, sealed plan and wrapper commands must share one occasion");
            prospective.request_step = verdict.step;
            prospective.init_step = init.step;
            prospective.run_step = run.step;
            execution += done.recorded - run.recorded;
            std::cout << "E1B " << id.GetString() << " opportunity=" << cycle_id << " date=" << date
                      << " branch=" << representation_names[active] << " horizon=" << p.horizon
                      << " verdict=" << verdict.step << " ready=" << ready.step << " init=" << init.step
                      << " run=" << run.step << " complete=" << done.step
                      << " children=" << done.value[1] << " valid=" << done.value[0] << " inactive=0/0\n";
        } else {
            system.connect({prospective.init, 0}, {prospective.wrapper, 0});
            system.connect({prospective.run, 0}, {prospective.wrapper, 1});
            for (unsigned i = 0; i < 2; ++i)
                system.connect({prospective.inputs[i], 0}, {prospective.wrapper, int(i + 3)});
            const address completion{prospective.wrapper, int(prospective.completion_port)};
            for (auto ep : {address{prospective.init, 0}, address{prospective.run, 0}, completion}) system.observe(ep);
            start = clock::now();
            for (const auto model : {prospective.wrapper, prospective.init, prospective.run,
                                     prospective.inputs[0], prospective.inputs[1]}) system.initialize(model);
            deferred += clock::now() - start;
            check(prospective.request(system.sim, estimates, system.at_date, stock), "Prospective request");
            system.drain();
            prospective.init_step = system.once(mark, {prospective.init, 0}).step;
            mark = system.events.size();
            native(system.sim.send_value(prospective.run, 0.), "Run wrapper");
            system.drain();
            prospective.run_step = system.once(mark, {prospective.run, 0}).step;
            done = system.once(mark, completion);
        }
        const auto action = prospective.complete(system.sim, done.value, op["cash"].GetDouble(), false, done.step,
                                                  selector ? cycle_id : 1, estimates);
        const auto& resource = prospective.resource(system.sim);
        std::set<const irt::simulation*> instances;
        for (const auto child_id : resource.embedded_sims) {
            const auto& child = resource.embedded_sims.get<irt::simulation>(child_id);
            check(instances.insert(&child).second, "Each program owns an independent child");
            check(child.limits.end() == std::nextafter(double(p.horizon), std::numeric_limits<double>::infinity()),
                  "Effective child horizon");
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
        unsigned calls = 0, inadmissible = 0;
        for (unsigned program : p.order) {
            const auto& result = prospective.results()[program];
            calls += result.calls;
            if (result.status == outcome::success && !result.admissible) ++inadmissible;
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
        unsigned frozen = 0;
        if (action) {
            for (unsigned m = 0; m < model_count; ++m)
                predicted[m] = zones[action - 1].predict(m);
            if (op.HasMember("prediction"))
                for (unsigned m = 0; m < model_count; ++m)
                    equal(*predicted[m], op["prediction"][m].GetDouble(), "Prediction before departure");
            mark = system.events.size();
            metrics.forecast(date, finish, predicted, action, cycle_id);
            system.drain();
            if (selector)
                for (const auto ep : system.definition.forecast) {
                    const auto forecast_event = system.once(mark, metrics.at(ep));
                    check(forecast_event.date == date && forecast_event.value[1] == action &&
                          forecast_event.value[2] == cycle_id, "Frozen forecast identity");
                    frozen = std::max(frozen, forecast_event.step);
                }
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
        if (selector && action)
            check(done.step < frozen && frozen < decision.step, "All forecasts must precede publication");
        if (selector) {
            std::cout << "E1B publication " << id.GetString() << " opportunity=" << cycle_id
                      << " date=" << date << " branch=" << representation_names[active]
                      << " program=" << (prospective.selected_program() ? p.name(*prospective.selected_program()) : "fallback")
                      << " inadmissible=" << inadmissible << " action=" << actions[action]
                      << " complete=" << done.step << " publish=" << decision.step;
            if (action) std::cout << " frozen=" << frozen << " forecast=" << *predicted[0] << '/'
                                  << *predicted[1] << '/' << *predicted[2];
            std::cout << '\n';
        }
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
        if (selector) {
            const auto pair = system.once(mark, metrics.at(system.definition.paired_status[0]));
            std::cout << "E1B retour " << id.GetString() << " opportunity=" << cycle_id << " zone=" << actions[action]
                      << " date=" << pair.date << " pair=" << pair.step << " kg=" << kg << " source="
                      << (std::string_view(id.GetString()).ends_with("synthetique") ? "synthetique" : "temoin-physique") << '\n';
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
              << " prepare=" << elapsed(construction) << " run_to_end=" << elapsed(execution)
              << " prototypes=" << prototypes << " prototype_models=" << prototype_models
              << " models=" << system.sim.models.size() << " adapter_links=" << system.connections
              << " coupled_models=" << system.coupled_models << " coupled_links=" << system.coupled_links
              << " outputs=" << system.messages << " bags=" << system.bags
              << " max_bags_at_date=" << system.max_at_date << " children=" << children << " calls=" << child_calls
              << " recorded_events=" << system.events.size() << " peak_resident_bytes=" << peak_resident_bytes()
              << '\n';
}

void probe_plan_completeness()
{
    lab system(2, 1);
    autonomous_selection selector(system, 0);
    autonomous_selection independent(system, 1);
    plan spec;
    spec.order.assign(repeated_order.begin(), repeated_order.end());
    spec.fractions = {fraction{0.8, "SEL"}, fraction{0.2, "SEL"}};
    const auto verdict = selector.at(system.definition.selected);
    prospective_branch branch(system, verdict, spec, 1., 1);
    prospective_branch other(system, independent.at(system.definition.selected), spec, 1., 1);
    branch.state(1., 1, 0, 10.);
    branch.state(1., 2, 1, 99.); // another occasion cannot complete this plan
    other.state(1., 1, 0, 60.);
    other.state(1., 1, 1, 40.);
    selector.request(1., 1);
    independent.request(1., 1);
    system.drain();
    selector.verify("E1B-completude", 0, 1, {}, 1);
    for (const auto ep : {branch.ready, branch.init, branch.run, branch.completion})
        check(system.since(0, ep).empty(), "An incomplete plan reached a wrapper command");
    const auto& resource = branch.prospective.resource(system.sim);
    check(resource.embedded_sims.empty() && resource.dynamic_frames.size() == 1 &&
          !resource.dynamic_frames.front().sealed, "Incomplete child plan must stay in collection");
    check(system.once(0, other.completion).value[0] == 3. &&
          other.prospective.resource(system.sim).embedded_sims.size() == 3,
          "Another account can complete a plan with the same local identifier");
    const auto mark = system.events.size();
    branch.state(1., 1, 1, 30.);
    system.drain();
    const auto ready = system.once(mark, branch.ready);
    const auto completion = system.once(mark, branch.completion);
    check(ready.value[2] == 1. && completion.value[2] == 1. && completion.value[0] == 3.,
          "An occupied but incomplete plan must execute when its own state arrives");
    for (const auto id : resource.embedded_sims) {
        const auto& child = resource.embedded_sims.get<irt::simulation>(id);
        auto factor = resource.factors.begin();
        ++factor;
        ++factor;
        equal(child.parameters[resource.factors.get<model_id>(*factor)].reals[0], 30.,
              "Cross-occasion state must stay out of the plan");
    }
    std::cout << "E1B incomplete opportunity=1 other=2 children=0 until own state ready="
              << ready.step << " complete=" << completion.step << " children=" << completion.value[0] << '\n';
    std::cout << "E1B isolated accounts share opportunity=1; each initializes exactly three independent children\n";
}
}

int main(int argc, char** argv)
{
    try {
        const bool autonomous = argc == 4 && std::string_view(argv[3]) == "--autonomous";
        check(argc == 3 || autonomous, "Expected a JSON fixture path, project directory and optional --autonomous");
        std::cout << std::setprecision(17);
        std::ifstream file(argv[1]);
        check(file.is_open(), "Open fixture");
        rapidjson::IStreamWrapper stream(file);
        rapidjson::Document input;
        if (autonomous) input.ParseStream<rapidjson::kParseFullPrecisionFlag>(stream);
        else input.ParseStream(stream);
        check(!input.HasParseError() && input.IsArray(), "Invalid fixture document");
        if (autonomous) {
            autonomous_fixtures(argv[2]);
            probe_plan_completeness();
        }
        else {
            probe_evidence(argv[2]);
            probe_duplicate_return();
        }
        for (const auto& value : input.GetArray()) fixture(value, autonomous);
    } catch (const run_error& error) {
        std::cerr << error.what() << " [" << error.code << ' ' << error.category
                  << ':' << error.native_code << "]\n";
        return 1;
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
