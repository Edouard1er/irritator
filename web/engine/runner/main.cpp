#include <irritator/core.hpp>
#include <irritator/helpers.hpp>
#include <irritator/modeling.hpp>
#include "native_wrapper.hpp"
#include <memory>
#include <rapidjson/document.h>
#include <rapidjson/schema.h>
#include <rapidjson/pointer.h>
#include <rapidjson/stringbuffer.h>
#include <rapidjson/writer.h>
#include "contracts.hpp"
#ifdef IRRITATOR_RUNNER_NATIVE_PROJECTS
#include "graph6d-config.hpp"
#include "guiers-memory.hpp"
#endif

#include <algorithm>
#include <cmath>
#include <charconv>
#include <cstdlib>
#include <iostream>
#include <limits>
#include <map>
#include <set>
#include <stdexcept>
#include <string>
#include <tuple>
#include <vector>
#if defined(_MSC_VER) && defined(_DEBUG)
#include <crtdbg.h>
#endif

namespace {
using V = rapidjson::Value;
using D = rapidjson::Document;
struct failure : std::runtime_error {
    std::string code;
    std::string diagnostics;
    int category = -1, native = -1;
    failure(std::string c, std::string m) : std::runtime_error(m), code(std::move(c)) {}
};
[[noreturn]] void fail(const char* code, const std::string& message) { throw failure(code,message); }
int legacy_engine_code(const irt::error_code& error) noexcept {
    // These numbers are part of the scientific runner diagnostics exposed by JSON.
    if (error.cat() == irt::category::simulation) {
        switch (static_cast<irt::simulation_errc>(error.value())) {
        case irt::simulation_errc::simulation_wrapper_not_enough_memory: return 58;
        case irt::simulation_errc::simulation_wrapper_source_error: return 59;
        case irt::simulation_errc::simulation_wrapper_parameter_error: return 61;
        case irt::simulation_errc::simulation_wrapper_input_error: return 62;
        case irt::simulation_errc::simulation_wrapper_output_error: return 63;
        case irt::simulation_errc::simulation_wrapper_embedded_simulation_source_error: return 64;
        case irt::simulation_errc::simulation_wrapper_embedded_simulation_initialization_error: return 65;
        case irt::simulation_errc::simulation_wrapper_embedded_simulation_search_error: return 66;
        case irt::simulation_errc::simulation_wrapper_embedded_simulation_observation_error: return 67;
        case irt::simulation_errc::simulation_wrapper_embedded_simulation_finalization_error: return 68;
        case irt::simulation_errc::event_capacity_error: return 69;
        case irt::simulation_errc::event_protocol_error: return 70;
        case irt::simulation_errc::simulation_wrapper_child_budget_error: return 71;
        case irt::simulation_errc::state_observer_source_error: return 72;
        case irt::simulation_errc::simulation_wrapper_trajectory_limit_error: return 73;
        default: break;
        }
    }
    return error.value();
}
void check(irt::status status, const char* code, const char* operation) {
    if (status.has_error()) {
        if(status.error().cat()==irt::category::simulation && status.error().value()==static_cast<int>(irt::simulation_errc::simulation_wrapper_trajectory_limit_error))
            fail("LIMIT_EXCEEDED","Native trajectory point/record serialization budget exceeded");
        failure f(code,operation);
        f.category = static_cast<int>(status.error().cat());
        f.native = legacy_engine_code(status.error());
        throw f;
    }
}
std::string str(const V& v) { return {v.GetString(),v.GetStringLength()}; }
void emit(const V& value) {
    rapidjson::StringBuffer buffer;
    rapidjson::Writer<rapidjson::StringBuffer> writer(buffer);
    if (!value.Accept(writer)) fail("SERIALIZATION_ERROR","Cannot serialize finite JSON result");
    if(value.IsObject()&&value.HasMember("scenarioTrajectories")&&buffer.GetSize()+1>4194304)
        fail("LIMIT_EXCEEDED","Trajectory response exceeds 4 MiB");
    std::cout << buffer.GetString() << '\n';
}
void unique_keys(const V& v, unsigned depth=0) {
    if (depth > 32) fail("INVALID_JSON","Maximum nesting depth exceeded");
    if (v.IsObject()) {
        std::set<std::string> names;
        for (auto it=v.MemberBegin();it!=v.MemberEnd();++it) {
            if (!names.insert(str(it->name)).second) fail("INVALID_JSON","Duplicate JSON member");
            unique_keys(it->value,depth+1);
        }
    } else if (v.IsArray()) for (const auto& item:v.GetArray()) unique_keys(item,depth+1);
}
template<class T> irt::model& allocate(irt::simulation& sim) { return irt::get_model(sim.alloc<T>()); }
using constructor = irt::model& (*)(irt::simulation&);
struct atomic_type { constructor make; irt::dynamics_type dynamics; };
template<class T> constexpr atomic_type atomic() { return {allocate<T>,irt::dynamics_typeof<T>()}; }
const std::map<std::string,atomic_type> registry{
     {"generator",atomic<irt::generator>()},
 {"event_tag",atomic<irt::event_tag>()},
 {"value_memory",atomic<irt::value_memory>()},
 {"event_operator",atomic<irt::event_operator>()},
 {"candidate_filter",atomic<irt::candidate_filter>()},
 {"candidate_select",atomic<irt::candidate_select>()},
 {"campaign_aggregate",atomic<irt::campaign_aggregate>()},
 {"campaign_broadcast",atomic<irt::campaign_broadcast>()},
 {"selection_priority",atomic<irt::selection_priority>()},
 {"state_observer",atomic<irt::state_observer>()},
 {"event_calendar",atomic<irt::event_calendar>()},
 {"temporal_pair",atomic<irt::temporal_pair>()},
 {"group_aggregate",atomic<irt::group_aggregate>()},
 {"zero_order_hold",atomic<irt::zero_order_hold>()},
    {"constant",atomic<irt::constant>()}, {"qss1_sum_2",atomic<irt::qss1_sum_2>()},
    {"qss1_sum_3",atomic<irt::qss1_sum_3>()}, {"qss1_integrator",atomic<irt::qss1_integrator>()},
    {"qss3_integrator",atomic<irt::qss3_integrator>()}, {"qss2_integrator",atomic<irt::qss2_integrator>()},
    {"qss1_multiplier",atomic<irt::qss1_multiplier>()}, {"qss3_multiplier",atomic<irt::qss3_multiplier>()},
    {"qss3_wsum_2",atomic<irt::qss3_wsum_2>()}, {"qss3_power",atomic<irt::qss3_power>()},
    {"qss3_inverse",atomic<irt::qss3_inverse>()}, {"qss3_square",atomic<irt::qss3_square>()},
    {"qss3_sqrt",atomic<irt::qss3_sqrt>()}
};
// Flat and coupled models use exactly the same native parameter setters.
void set_parameters(irt::parameter& target,const std::string& type,const V& p) {
    if (registry.contains(type)) target.init_from(registry.at(type).dynamics);
    if(type=="event_tag") { target.reals[0]=p["identity"].GetDouble(); target.reals[1]=p["campaign"].GetDouble(); target.integers[0]=p.HasMember("preserveCampaign") ? static_cast<irt::i64>(p["preserveCampaign"].GetDouble()) : 0; }
    else if(type=="group_aggregate") { target.integers[0]=static_cast<irt::i64>(p["operation"].GetDouble()); target.integers[1]=static_cast<irt::i64>(p["validation"].GetDouble()); target.integers[2]=static_cast<irt::i64>(p["required"].GetDouble()); target.integers[3]=static_cast<irt::i64>(p["capacity"].GetDouble()); target.reals[0]=p["endCount"].GetDouble(); }
    else if(type=="temporal_pair") { target.integers[1]=static_cast<irt::i64>(p["requireDuration"].GetDouble()); target.integers[0]=static_cast<irt::i64>(p["requireContext"].GetDouble()); target.integers[3]=static_cast<irt::i64>(p["capacity"].GetDouble()); }
    else if(type=="event_calendar") { target.integers[0]=static_cast<irt::i64>(p["relative"].GetDouble()); target.integers[3]=static_cast<irt::i64>(p["capacity"].GetDouble()); }
    else if(type=="state_observer") { target.integers[3]=static_cast<irt::i64>(p["capacity"].GetDouble()); }
    else if(type=="value_memory") { target.reals[0]=p["initial"].GetDouble(); target.integers[0]=static_cast<irt::i64>(p["emitOnWrite"].GetDouble()); target.integers[3]=static_cast<irt::i64>(p["capacity"].GetDouble()); }
    else if(type=="event_operator") { if(p.HasMember("outputIdentity")) target.reals[3]=p["outputIdentity"].GetDouble()+1; target.reals[0]=p["left"].GetDouble(); target.reals[1]=p["right"].GetDouble(); target.reals[2]=p["epsilon"].GetDouble(); target.integers[0]=static_cast<irt::i64>(p["operation"].GetDouble()); target.integers[1]=static_cast<irt::i64>(p["required"].GetDouble()); target.integers[2]=static_cast<irt::i64>(p["automatic"].GetDouble()); target.integers[3]=static_cast<irt::i64>(p["capacity"].GetDouble()); }
    else if(type=="candidate_filter") { target.reals[0]=p["defaultAction"].GetDouble(); target.reals[1]=p["defaultCondition"].GetDouble(); target.integers[0]=static_cast<irt::i64>(p["required"].GetDouble()); target.integers[3]=static_cast<irt::i64>(p["capacity"].GetDouble()); }
    else if(type=="candidate_select") { target.reals[0]=p["fallback"].GetDouble(); target.integers[0]=static_cast<irt::i64>(p["direction"].GetDouble()); target.integers[1]=static_cast<irt::i64>(p["requireAction"].GetDouble()); if(p.HasMember("emitFallback")) target.integers[2]=static_cast<irt::i64>(p["emitFallback"].GetDouble()); if(p.HasMember("requireSecondary")) target.reals[1]=p["requireSecondary"].GetDouble(); if(p.HasMember("secondaryDirection")) target.reals[2]=p["secondaryDirection"].GetDouble(); target.integers[3]=static_cast<irt::i64>(p["capacity"].GetDouble()); }
    else if(type=="campaign_aggregate" || type=="campaign_broadcast" || type=="selection_priority") {
        target.integers[3]=static_cast<irt::i64>(p["capacity"].GetDouble());
        if(type=="campaign_aggregate") { target.integers[0]=static_cast<irt::i64>(p["operation"].GetDouble()); if(p.HasMember("streaming")) target.integers[1]=static_cast<irt::i64>(p["streaming"].GetDouble()); }
        if(type=="selection_priority") { target.reals[0]=p["primaryPriority"].GetDouble(); target.reals[1]=p["secondaryPriority"].GetDouble(); }
    }
    else if(type=="generator") {
        target.set_generator_ta(p["period"].GetDouble());
        target.reals[irt::generator_tag::value]=p["value"].GetDouble();
        auto& options=target.integers[irt::generator_tag::i_options];
        irt::bitflags<irt::generator::option> flags(options);
        flags.set(irt::generator::option::legacy_modulation, true);
        options=static_cast<irt::i64>(flags.to_unsigned());
    }
    else if(type=="constant") target.set_constant(p["value"].GetDouble(),p["offset"].GetDouble());
    else if(type=="qss1_integrator" || type=="qss2_integrator" || type=="qss3_integrator") target.set_integrator(p["X"].GetDouble(),p["dQ"].GetDouble());
    else if(type=="qss3_wsum_2") target.set_wsum2(p["coeff-0"].GetDouble(),p["coeff-1"].GetDouble());
    else if(type=="qss3_power") target.set_power(p["n"].GetDouble());
}
const V& descriptor(const D& catalog,const std::string& type) {
    for(const auto& c:catalog["components"].GetArray()) if(str(c["type"])==type) return c;
    fail("UNKNOWN_COMPONENT","Unsupported component type: "+type);
}
int limit(const D& doc,const char* name,int cap) {
    return doc.HasMember("limits") && doc["limits"].HasMember(name) ? doc["limits"][name].GetInt() : cap;
}
void configure_debug_diagnostics() {
#ifdef IRRITATOR_ENABLE_DEBUG
    irt::debug::scientific_trace() = nullptr;
    if (const auto* path = std::getenv("IRRITATOR_TRACE_FILE"); path && *path) {
        auto* trace = std::fopen(path, "a");
        if (!trace) fail("INITIALIZATION_ERROR", "Cannot open scientific diagnostic log");
        irt::debug::scientific_trace() = trace;
    } else if (const auto* verbose = std::getenv("IRRITATOR_TRACE"); verbose && std::string_view(verbose) == "stderr") {
        irt::debug::scientific_trace() = stderr;
    }
    // The native Debug allocator opens irt-mem.txt, with stdout as fallback.
    // Allocation-by-allocation tracing grows with scenario copies and can
    // exhaust the HTTP stderr budget even for small valid v3 graphs. Silence
    // only this verbose trace; assertions and actual stderr errors stay active.
    // Refuse the stdout fallback before any engine allocation.
    auto* stream=irt::debug::mem_file();
    if(stream==stdout) fail("INITIALIZATION_ERROR","Cannot open Debug diagnostic stream in working directory");
#ifdef _WIN32
    const char* sink="NUL";
#else
    const char* sink="/dev/null";
#endif
    if(!std::freopen(sink,"w",stream)) fail("INITIALIZATION_ERROR","Cannot configure Debug allocation trace sink");
#endif
}
#include "structural.hpp"
#include "hierarchy.hpp"
#include "json_wrapper.hpp"
D execute(const D& doc,const D& catalog) {
    structural_validator structure(doc,catalog);structure.run();
    const auto& model=doc["model"];
    const auto& components=model["components"];
    const double start=doc["simulation"]["start"].GetDouble(), end=doc["simulation"]["end"].GetDouble();
    if (!(end>start) || end-start>1e9) fail("INVALID_TIME","Expected start < end and horizon <= 1e9");
    const auto max_calls=limit(doc,"maxRunCalls",100000), max_points=limit(doc,"maxPoints",20000);
    const bool v3=doc["schemaVersion"].GetInt()==3;
    const bool hierarchical=doc["schemaVersion"].GetInt()>=2;
    if (!hierarchical) {
    if (components.Size()>unsigned(limit(doc,"maxComponents",128)) ||
        model["connections"].Size()>unsigned(limit(doc,"maxConnections",512))) fail("LIMIT_EXCEEDED","Model size budget exceeded");
    std::map<std::string,const V*> specs;
    for (const auto& c:components.GetArray()) {
        const auto id=str(c["id"]), type=str(c["type"]);
        if (!specs.emplace(id,&c).second) fail("INVALID_MODEL","Duplicate component id: "+id);
        const auto& desc=descriptor(catalog,type);
        if (!registry.contains(type)) fail("UNKNOWN_COMPONENT","Missing constructor: "+type);
        const auto& params=c["parameters"];
        for(const auto& key:desc["required"].GetArray()) if(!params.HasMember(key.GetString())) fail("INVALID_PARAMETER","Missing parameter: "+str(key));
        for(auto p=params.MemberBegin();p!=params.MemberEnd();++p) {
            if(!desc["parameters"].HasMember(p->name)) fail("INVALID_PARAMETER","Unknown parameter: "+str(p->name));
            const auto& bounds=desc["parameters"][p->name];
            double value=p->value.GetDouble();
            if((str(bounds["type"])=="integer" && std::floor(value)!=value) || !std::isfinite(value) || value<bounds["minimum"].GetDouble() || value>bounds["maximum"].GetDouble()) fail("INVALID_PARAMETER","Parameter out of bounds: "+str(p->name));
        }
    }
    auto find=[&](const V& id)->const V& {
        auto it=specs.find(str(id));
        if(it==specs.end()) fail("INVALID_REFERENCE","Unknown component: "+str(id));
        return *it->second;
    };
    std::set<std::string> edges, observed;
    for(const auto& edge:model["connections"].GetArray()) {
        const auto& from=edge["from"]; const auto& to=edge["to"];
        const auto& a=descriptor(catalog,str(find(from["component"])["type"]));
        const auto& b=descriptor(catalog,str(find(to["component"])["type"]));
        if(from["port"].GetUint()>=a["outputs"].Size() || to["port"].GetUint()>=b["inputs"].Size()) fail("INVALID_CONNECTION","Invalid port number or direction");
        const auto key=str(from["component"])+":"+std::to_string(from["port"].GetInt())+">"+str(to["component"])+":"+std::to_string(to["port"].GetInt());
        if(!edges.insert(key).second) fail("INVALID_CONNECTION","Duplicate connection");
    }
    double estimated=0;
    for(const auto& o:model["observations"].GetArray()) {
        find(o["component"]);
        if(!observed.insert(str(o["component"])).second) fail("OBSERVATION_ERROR","Duplicate observation");
        const auto dt=o["samplingInterval"].GetDouble();
        if(!(start+dt>start) || !(end+dt>end)) fail("OBSERVATION_ERROR","Sampling interval cannot advance floating point time");
        estimated+=std::ceil((end-start)/dt)+2;
        if(estimated>max_points) fail("LIMIT_EXCEEDED","Potential sampling grid exceeds maxPoints (including terminal margin)");
    }

    }
    std::unique_ptr<native_hierarchy> hierarchy;
    std::unique_ptr<json_wrappers> wrappers;
    if(v3) wrappers=std::make_unique<json_wrappers>(doc,catalog);
    else if(hierarchical) hierarchy=std::make_unique<native_hierarchy>(doc,catalog);
    structure.check_bindings();
    configure_debug_diagnostics();
    std::unique_ptr<irt::simulation> flat;
    if(wrappers) wrappers->build();
    else if(hierarchy) hierarchy->build(); else flat=std::make_unique<irt::simulation>();
    auto* graph=wrappers?wrappers->parent.get():hierarchy.get();
    auto& sim=graph?graph->project->sim:*flat;
    if(!graph && (!sim.can_alloc(components.Size()) || !sim.can_connect(model["connections"].Size()))) fail("LIMIT_EXCEEDED","Engine capacity unavailable");
    std::map<std::string,irt::model_id> ids;
    if(graph) ids=graph->models;
    else {
    for(const auto& c:components.GetArray()) {
        const auto type=str(c["type"]);
        auto& native=registry.at(type).make(sim);
        const auto id=sim.get_id(native);
        ids.emplace(str(c["id"]),id);
        set_parameters(sim.parameters[id],type,c["parameters"]);
    }
    for(const auto& e:model["connections"].GetArray())
        check(sim.connect(sim.models.get(ids.at(str(e["from"]["component"]))),e["from"]["port"].GetInt(),
                          sim.models.get(ids.at(str(e["to"]["component"]))),e["to"]["port"].GetInt()),"INVALID_CONNECTION","simulation.connect");
    }
    sim.limits.set_bound(start,end);
    std::vector<irt::observer_id> observers;
    for(const auto& o:model["observations"].GetArray()) {
        auto& m=sim.models.get(ids.at(str(o["component"])));
        check(sim.observe(m,o["samplingInterval"].GetDouble()),"OBSERVATION_ERROR","simulation.observe");
        observers.push_back(m.obs_id);
    }
    if(wrappers) check(sim.srcs.prepare(),"INITIALIZATION_ERROR","simulation.srcs.prepare");
    const auto initialized=sim.initialize();
    if(initialized.has_error()&&wrappers&&initialized.error().cat()==irt::category::simulation&&
       initialized.error().value()==static_cast<int>(irt::simulation_errc::simulation_wrapper_embedded_simulation_initialization_error)) {
        // Inspect only owned factor parameters after a cleanly returned child
        // initialization failure. Never advance that partially prepared child.
        try { wrappers->audit_parameters(); }
        catch(failure& error) { error.category=static_cast<int>(initialized.error().cat());error.native=legacy_engine_code(initialized.error());throw; }
    }
    check(initialized,"INITIALIZATION_ERROR","simulation.initialize");
    if(wrappers) wrappers->audit_initialized();
    std::vector<irt::vector<irt::resampled_sample>> histories(observers.size());
    std::size_t total = 0;
    const auto collect_samples = [&](double now) {
        sim.tick_resamplers(now);
        bool over_budget = false;
        const auto drained = sim.drain_observations([&](const irt::observation_batch& batch) -> irt::status {
            const auto it = std::find(observers.begin(), observers.end(), batch.id);
            if (it == observers.end()) return irt::success();
            if (batch.points.size() > static_cast<std::size_t>(max_points) - total) {
                over_budget = true;
                return irt::make_error(irt::simulation_errc::event_capacity_error);
            }
            auto& history = histories[static_cast<std::size_t>(it - observers.begin())];
            if (!history.can_alloc(batch.points.size()) && !history.grow<2, 1>(batch.points.size()))
                return irt::make_error(irt::simulation_errc::event_capacity_error);
            history.insert(history.end(), batch.points.begin(), batch.points.end());
            total += batch.points.size();
            return irt::success();
        });
        if (over_budget) fail("LIMIT_EXCEEDED", "Output point budget exceeded");
        check(drained, "OBSERVATION_ERROR", "simulation.drain_observations");
    };
    unsigned calls=0;
    try {
        while(!sim.current_time_expired()) {
            if(calls>=unsigned(max_calls)) fail("LIMIT_EXCEEDED","Scheduler call budget exceeded");
            ++calls;
            check(sim.run(),"EXECUTION_ERROR","simulation.run");
            if(wrappers) wrappers->collect(calls);
            collect_samples(sim.current_time());
        }
    } catch(...) {
        const auto cleanup=sim.finalize();
        if(cleanup.has_error()) std::cerr << "finalize failed during error cleanup\n";
        throw;
    }
    check(sim.finalize(),"EXECUTION_ERROR","simulation.finalize");
    collect_samples(std::numeric_limits<double>::infinity());

    D result(rapidjson::kObjectType); auto& a=result.GetAllocator();
    result.AddMember("schemaVersion",1,a).AddMember("status","completed",a);
    result.AddMember("modelId",V(model["id"],a),a);
    V timing(rapidjson::kObjectType);
    const double final_time=sim.current_time();
    if(!std::isfinite(final_time) || final_time!=end) fail("EXECUTION_ERROR","Unexpected final time");
    timing.AddMember("start",start,a).AddMember("end",end,a).AddMember("finalTime",final_time,a).AddMember("runCalls",calls,a);
    result.AddMember("simulation",timing,a);
    V observations(rapidjson::kArrayType);
    std::size_t index=0;
    for(const auto& o:model["observations"].GetArray()) {
        V output(rapidjson::kObjectType), samples(rapidjson::kArrayType);
        output.AddMember("component",V(o["component"],a),a).AddMember("samplingInterval",o["samplingInterval"].GetDouble(),a);
        double previous = -std::numeric_limits<double>::infinity();
        for (const auto& sample : histories.at(index++)) {
            if (!std::isfinite(sample.t) || !std::isfinite(sample.value) ||
                sample.t < start || sample.t > end || sample.t <= previous)
                fail("OBSERVATION_ERROR", "Non-finite or unordered history");
            previous = sample.t;
            V point(rapidjson::kObjectType);
            point.AddMember("time", sample.t, a).AddMember("value", sample.value, a);
            samples.PushBack(point, a);
        }
        if(samples.Empty()) fail("OBSERVATION_ERROR","No published samples for requested component");
        output.AddMember("samples",samples,a); observations.PushBack(output,a);
    }
    result.AddMember("observations",observations,a);
    V diagnostics(rapidjson::kObjectType);
    diagnostics.AddMember("observationPolicy","engine-resampled-sealed-deduplicated",a).AddMember("engineVersion","0.1.0",a).AddMember("adapterVersion","0.1.0",a);
    if(graph) diagnostics.AddMember("nativeModelCount",static_cast<unsigned>(graph->models.size()),a).AddMember("distinctNativeModelIds",true,a);
    result.AddMember("diagnostics",diagnostics,a);
    if(wrappers) wrappers->append_result(result);
    return result;
}
}
#ifdef IRRITATOR_RUNNER_NATIVE_PROJECTS
int run_graph6d(std::string_view scenario, std::string_view variant = "graph-6d-gain-observation");
int run_configured_graph6d(const rapidjson::Value& request);
int run_generic_graph(const rapidjson::Value& request, bool export_files);
int run_guiers_mobility(const rapidjson::Value& request, bool fishing, bool coupled);
int run_guiers_interactive(std::size_t input_limit);
#endif

int main(int argc,char** argv) {
#ifdef _MSC_VER
    // This executable is an unattended child process. A native abort must
    // terminate it, never wait for a CRT dialog or Windows fault reporting.
    (void)_set_error_mode(_OUT_TO_STDERR);
    _set_abort_behavior(0,_WRITE_ABORT_MSG | _CALL_REPORTFAULT);
#ifdef _DEBUG
    _CrtSetReportMode(_CRT_ASSERT, _CRTDBG_MODE_FILE);
    _CrtSetReportFile(_CRT_ASSERT, _CRTDBG_FILE_STDERR);
#endif
#endif
    try {
#ifdef IRRITATOR_RUNNER_NATIVE_PROJECTS
        const auto command = argc == 2 ? std::string_view(argv[1]) : std::string_view{};
        if (command == "--guiers-interactive-version") {
            std::cout << "{\"schemaVersion\":1,\"protocol\":\"guiers-interactive\"}\n";
            return 0;
        }
        const bool generic = command == "--graph-generic" || command == "--graph-generic-export";
        const bool coupled = command == "--guiers-coupled";
        const bool fishing = command == "--guiers-fishing" || coupled;
        const bool interactive = command == "--guiers-interactive";
        const bool mobility = command == "--guiers-mobility" || fishing || interactive;
        if (generic || mobility || command == "--graph6d-configured") {
            const bool guarded = mobility && std::getenv("GUIERS_PROCESS_MEMORY_BYTES");
            if (guarded) {
                const auto* experiment = std::getenv("GUIERS_MEMORY_EXPERIMENT");
#ifdef IRRITATOR_QUALIFY_H1_04
                const bool fleet_trial = coupled && experiment && std::string_view(experiment) == "H1-04";
                const bool qualified_trial = fleet_trial || (coupled && experiment && std::string_view(experiment) == "H1-06");
                const auto resource = fleet_trial ? "available memory and commit for H1-04" : "available memory and commit for H1-06";
#else
                const bool qualified_trial = coupled && experiment && std::string_view(experiment) == "H1-06";
                const auto resource = "available memory and commit for H1-06";
#endif
                const auto historic = 1536U * 1024 * 1024;
                const auto experimental = 2048U * 1024 * 1024;
                const auto budget = guiers_budget::read("GUIERS_PROCESS_MEMORY_BYTES", 0, qualified_trial ? experimental : historic);
                if (budget > historic) {
                    const auto available = guiers_h50_memory_available();
                    if (budget != experimental || budget > available)
                        fail("MEMORY_LIMIT", guiers_budget::exceeded(resource, budget,
                            available, "GUIERS_PROCESS_MEMORY_BYTES"));
                }
                if (!limit_guiers_process_memory(budget))
                    fail("MEMORY_LIMIT", "Cannot establish the requested Guiers process memory budget");
            }
            const auto input_limit = mobility ? (guarded ? guiers_budget::read("GUIERS_NATIVE_BYTES", 512 * 1024, 32 * 1024 * 1024) : 512 * 1024) :
                generic ? 192 * 1024 : 4096;
            if (interactive) {
                try {
                    return run_guiers_interactive(input_limit);
                } catch (const std::invalid_argument& error) {
                    fail("INVALID_MODEL", error.what());
                } catch (const graph6d::run_error& error) {
                    fail(error.code, error.what());
                } catch (const std::bad_alloc&) {
                    fail("MEMORY_LIMIT", "Native Guiers memory allocation failed");
                }
            }
            std::string input;
            char buffer[4096];
            while (std::cin.read(buffer, sizeof buffer) || std::cin.gcount()) {
                input.append(buffer, static_cast<std::size_t>(std::cin.gcount()));
                if (input.size() > input_limit)
                    fail("LIMIT_EXCEEDED", mobility ? guiers_budget::exceeded("configuration bytes", input.size(), input_limit, "GUIERS_NATIVE_BYTES") :
                        generic ? "Generic graph stdin exceeds 192 KiB" : "Configured 6D stdin exceeds 4 KiB");
            }
            if (input.find('\0') != std::string::npos) fail("INVALID_JSON", "NUL byte in JSON document");
            D request;
            request.Parse<rapidjson::kParseValidateEncodingFlag | rapidjson::kParseIterativeFlag |
                          rapidjson::kParseFullPrecisionFlag>(input.data(), input.size());
            if (request.HasParseError()) fail("INVALID_JSON", mobility ? "Invalid mobility JSON" :
                generic ? "Invalid generic graph JSON" : "Invalid configured 6D JSON");
            unique_keys(request);
            if (generic && input.size() > 128 * 1024 &&
                (!request.IsObject() || !request.HasMember("schemaVersion") || request["schemaVersion"] != 2))
                fail("LIMIT_EXCEEDED", "Generic graph v1 stdin exceeds 128 KiB");
            try {
                if (mobility)
                    return run_guiers_mobility(request, fishing, coupled);
                return generic ? run_generic_graph(request, command == "--graph-generic-export") : run_configured_graph6d(request);
            } catch (const std::invalid_argument& error) {
                fail("INVALID_MODEL", error.what());
            } catch (const graph6d::run_error& error) {
                failure result(error.code, error.what());
                result.category = error.category;
                result.native = error.native_code;
                throw result;
            } catch (const std::bad_alloc&) {
                if (mobility) fail("MEMORY_LIMIT", "Native Guiers memory allocation failed");
                if (generic && request.IsObject() && request.HasMember("schemaVersion") && request["schemaVersion"] == 2)
                    fail("MEMORY_LIMIT", "Native graph memory allocation failed");
                throw;
            }
        }
        if ((argc == 3 || argc == 4) && std::string_view(argv[1]) == "--graph6d") {
            if (argc == 4)
                return run_graph6d(argv[2], argv[3]);
            return run_graph6d(argv[2]);
        }
#endif
        D catalog; catalog.Parse(catalog_json);
        if(argc==2 && std::string(argv[1])=="--describe") { emit(catalog); return 0; }
        if(argc==2 && std::string(argv[1])=="--capabilities") {
            rapidjson::Document capabilities;
            capabilities.Parse(runner_capabilities_json);
            emit(capabilities); return 0;
        }
        if(argc!=1) fail("INVALID_ARGUMENT","Only --describe and --capabilities are supported");
        std::string input; char buffer[4096];
        while(std::cin.read(buffer,sizeof buffer) || std::cin.gcount()) {
            input.append(buffer,static_cast<std::size_t>(std::cin.gcount()));
            if(input.size()>1048576) fail("LIMIT_EXCEEDED","stdin exceeds 1 MiB");
        }
        if(input.find('\0')!=std::string::npos) fail("INVALID_JSON","NUL byte in JSON document");
        D doc; doc.Parse<rapidjson::kParseValidateEncodingFlag | rapidjson::kParseIterativeFlag>(input.data(),input.size());
        if(doc.HasParseError()) fail("INVALID_JSON","Invalid JSON document at byte "+std::to_string(doc.GetErrorOffset()));
        unique_keys(doc);
        const int version=doc.IsObject() && doc.HasMember("schemaVersion") && doc["schemaVersion"].IsInt()?doc["schemaVersion"].GetInt():1;
        D schema; schema.Parse(version==3?request_v3_schema_json:version==2?request_v2_schema_json:request_schema_json);
        rapidjson::SchemaDocument compiled(schema);
        rapidjson::SchemaValidator validator(compiled);
        if(!doc.Accept(validator)) {
            rapidjson::StringBuffer pointer;validator.GetInvalidDocumentPointer().Stringify(pointer);
            std::string path=pointer.GetString(),code="DOCUMENT_SCHEMA",message="Document violates JSON schema",expected=std::string("JSON schema: ")+validator.GetInvalidSchemaKeyword();
            std::string definition,instance,parameter;
            const auto* found=rapidjson::Pointer(path.c_str()).Get(doc);
            if(const auto pos=path.find("/factors/");pos!=path.npos) {
                const auto end=path.find('/',pos+9);const auto factor_path=path.substr(0,end);
                const auto* factor=rapidjson::Pointer(factor_path.c_str()).Get(doc);
                if(factor&&factor->IsObject()&&factor->HasMember("type")&&(*factor)["type"].IsString()&&factor->HasMember("values")&&(*factor)["values"].IsArray()&&(*factor)["values"].Empty()) {
                    const auto type=str((*factor)["type"]);
                    if(type=="fixed"||type=="fixed-add"||type=="fixed-mult") {path=factor_path+"/values";found=&(*factor)["values"];code="FACTOR_DOMAIN";message="Factor domain must be nonempty";expected="nonempty numeric domain";
                        parameter="factors."+(factor->HasMember("id")&&(*factor)["id"].IsString()?str((*factor)["id"]):factor_path.substr(pos+9))+".values";
                        const auto owner_end=factor_path.rfind("/experiment/factors/");
                        if(owner_end!=factor_path.npos)if(const auto* owner=rapidjson::Pointer(factor_path.substr(0,owner_end).c_str()).Get(doc);owner&&owner->IsObject()) {
                            if(owner->HasMember("id")&&(*owner)["id"].IsString())instance=str((*owner)["id"]);
                            if(owner->HasMember("experiment")&&(*owner)["experiment"].IsObject()&&(*owner)["experiment"].HasMember("definition")&&(*owner)["experiment"]["definition"].IsString())definition=str((*owner)["experiment"]["definition"]);
                        }
                    }
                }
            }
            failure error("INVALID_MODEL","Schema violation at "+path+" ("+validator.GetInvalidSchemaKeyword()+")");
            D details(rapidjson::kArrayType);auto& a=details.GetAllocator();V item(rapidjson::kObjectType);
            item.AddMember("code",V(code.c_str(),a),a).AddMember("severity","error",a).AddMember("path",V(path.c_str(),a),a).AddMember("definition",definition.empty()?V():V(definition.c_str(),a),a).AddMember("instance",V(instance.c_str(),a),a).AddMember("connection",V(),a).AddMember("parameter",parameter.empty()?V():V(parameter.c_str(),a),a).AddMember("found",found?V(*found,a):V(),a).AddMember("expected",V(expected.c_str(),a),a).AddMember("message",V(message.c_str(),a),a);
            details.PushBack(item,a);rapidjson::StringBuffer encoded;rapidjson::Writer<rapidjson::StringBuffer> writer(encoded);details.Accept(writer);error.diagnostics=encoded.GetString();throw error;
        }
        emit(execute(doc,catalog));
        return 0;
    } catch(const failure& f) {
        D result(rapidjson::kObjectType); auto& a=result.GetAllocator();
        V error(rapidjson::kObjectType);
        error.AddMember("code",V(f.code.c_str(),a),a).AddMember("message",V(f.what(),a),a);
        if(!f.diagnostics.empty()) { D details; details.Parse(f.diagnostics.c_str()); error.AddMember("diagnostics",V(details,a),a); }
        if(f.category>=0) { error.AddMember("engineCategory",f.category,a); error.AddMember("engineCode",f.native,a); }
        result.AddMember("schemaVersion",1,a).AddMember("status","failed",a).AddMember("error",error,a);
        emit(result); std::cerr << f.code << ": " << f.what() << '\n'; return 2;
    } catch(const std::exception& e) {
        std::cerr << "INTERNAL_ERROR: " << e.what() << '\n';
        std::cout << "{\"schemaVersion\":1,\"status\":\"failed\",\"error\":{\"code\":\"INTERNAL_ERROR\",\"message\":\"Runner internal failure\"}}\n";
        return 3;
    }
}
