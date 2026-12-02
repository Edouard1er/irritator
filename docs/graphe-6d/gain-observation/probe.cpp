#define IRRITATOR_RUNNER_ENGINE_VERSION "0.1.0"
#include "../../../web/engine/runner/graph6d.cpp"

#include <bit>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <map>

namespace {
using coefficients = std::array<double, 3>;

void check(bool condition, const std::string& message)
{
    if (!condition)
        throw std::runtime_error(message);
}

std::string path_of(std::string_view instance, std::string_view atom)
{
    return "root/" + std::string(instance) + "/" + std::string(atom);
}

bool corrected_source(std::string_view path)
{
    return path.ends_with("/growth") || path.ends_with("/derivative") || path.ends_with("/flux");
}

bool added(std::string_view path)
{
    return path.substr(path.rfind('/') + 1).starts_with("obs_");
}

struct channel_data {
    std::uint64_t raw_count = 0, publications = 0;
    std::vector<irt::raw_sample> raws;
    std::vector<irt::resampled_sample> points;
    std::vector<std::pair<double, coefficients>> inputs;
    double gain = std::numeric_limits<double>::quiet_NaN();
};

struct capture final : irt::observation_sink {
    grid_sink& grid;
    std::ostream* trace;
    std::vector<channel_data> data;
    std::unordered_map<irt::observer_id, std::size_t> indices;

    capture(grid_sink& grid, const irt::variable_observer& group, std::ostream* trace)
      : grid(grid), trace(trace), data(grid.channels.size())
    {
        for (std::size_t i = 0; i < grid.channels.size(); ++i)
            indices.emplace(group.subs.get<irt::observer_id>(grid.channels[i].subscription), i);
    }

    irt::status consume(const irt::observation_batch& batch) noexcept override
    {
        const auto i = indices.find(batch.id);
        if (i == indices.end())
            return irt::make_error(irt::simulation_errc::range_error);
        auto& current = data[i->second];
        current.raw_count += batch.raws.size();
        current.publications += batch.points.size();
        if (trace) {
            const auto& path = grid.channels[i->second].path;
            for (const auto& raw : batch.raws)
                *trace << "raw," << raw.t << ',' << path << ',' << raw.value << ','
                       << raw.slope << ',' << raw.curvature << '\n';
            if (std::isfinite(current.gain))
                current.points.insert(current.points.end(), batch.points.begin(), batch.points.end());
            if (path.starts_with("root/E1_3/"))
                for (const auto& point : batch.points)
                    if (point.t >= 16.3 && point.t <= 23.)
                        *trace << "published," << point.t << ',' << path << ',' << point.value << '\n';
            if (std::isfinite(current.gain))
                current.raws.insert(current.raws.end(), batch.raws.begin(), batch.raws.end());
        }
        return grid.consume(batch);
    }

    void rewind(const irt::simulation& sim) noexcept override { grid.rewind(sim); }
};

template<class D>
void write_coefficients(std::ostream& out, const D& values)
{
    for (int i = 0; i < 3; ++i)
        out << ',' << values[i];
}

struct deviation {
    double max = 0., time = 0.;
    std::uint64_t count = 0;

    void compare(double t, double actual, double expected)
    {
        check(std::isfinite(actual) && std::isfinite(expected), "Nonfinite gain check");
        const double error = std::abs(actual - expected);
        ++count;
        if (error > max) {
            max = error;
            time = t;
        }
    }

    template<class Writer>
    void write(Writer& writer, const char* key) const
    {
        writer.Key(key); writer.StartObject();
        writer.Key("count"); writer.Uint64(count);
        writer.Key("maxAbs"); writer.Double(max);
        writer.Key("day"); writer.Double(time);
        writer.EndObject();
    }
};

template<class Writer>
void validate_gain(Writer& writer, const channel_data& channel, const series& grid, double horizon)
{
    const auto& incoming = channel.inputs;
    check(!incoming.empty() && incoming.front().first == 0., "Missing start input " + grid.path);
    const auto expected = [&](std::size_t index, double t) {
        const auto& [anchor, coefficient] = incoming[index];
        const auto age = t - anchor;
        const auto [v, slope, q] = coefficient;
        return coefficients{channel.gain * (v + age * (slope + age * q)),
                            channel.gain * (slope + 2. * age * q), 2. * channel.gain * q};
    };
    const auto select = [&](std::size_t& i, double day, bool inclusive) {
        while (i + 1 < incoming.size() && (incoming[i + 1].first < day ||
                (inclusive && incoming[i + 1].first == day)))
            ++i;
        return expected(i, day);
    };
    deviation value, slope, curvature, published, common, right_at_knot;
    std::size_t index = 0;
    for (std::size_t i = 0; i < channel.raws.size(); ++i) {
        const auto& raw = channel.raws[i];
        if (i + 1 < channel.raws.size() && channel.raws[i + 1].t == raw.t)
            continue;
        const auto e = select(index, raw.t, true);
        value.compare(raw.t, raw.value, e[0]);
        slope.compare(raw.t, raw.slope, e[1]);
        curvature.compare(raw.t, raw.curvature, e[2]);
    }
    index = 0;
    std::size_t right_index = 0;
    for (const auto& point : channel.points) {
        const bool sealed = point.t == 0. || point.t == horizon;
        const auto e = select(index, point.t, sealed);
        const auto right = select(right_index, point.t, true);
        published.compare(point.t, point.value, e[0]);
        if (index != right_index)
            right_at_knot.compare(point.t, point.value, right[0]);
    }
    index = 0;
    for (std::size_t i = 0; i < grid.values.size(); ++i) {
        const auto t = static_cast<double>(i) / samples_per_day;
        common.compare(t, grid.values[i], select(index, t, true)[0]);
    }
    writer.StartObject();
    writer.Key("k"); writer.Double(channel.gain);
    writer.Key("inputMessages"); writer.Uint64(incoming.size());
    value.write(writer, "rawValue");
    slope.write(writer, "rawSlope");
    curvature.write(writer, "rawCurvature");
    published.write(writer, "nativePublished");
    common.write(writer, "commonGridRight");
    right_at_knot.write(writer, "publishedVsRightAtKnot");
    writer.EndObject();
}

struct port_name {
    std::string path;
    int number;
};

struct trace_model {
    irt::model_id id;
    std::string path;
};

class devs_trace {
public:
    devs_trace(irt::project& project, const irt::modeling& modeling, capture& sink, std::ostream& out)
      : sim(project.sim), sink(sink), out(out)
    {
        for (const auto& tree : project.tree_nodes) {
            if (tree.unique_id.sv() == "root")
                continue;
            const auto prefix = "root/" + std::string(tree.unique_id.sv()) + "/";
            modeling.ids.read([&](const auto& ids, auto) {
                const auto& generic = ids.generic_components.get(ids.components[tree.id].id.generic_id);
                for (const auto& child : generic.children) {
                    const auto id = generic.children.get_id(child);
                    names.push_back({tree.children[id].mdl, prefix + std::string(generic.children_names[id].sv())});
                }
                // Component sum ports expand into extra native sum atoms at the tail.
                for (std::size_t i = generic.children.max_used(); i < tree.children.size(); ++i) {
                    const auto& child = tree.children[i];
                    check(child.is_model(), "Invalid expanded sum");
                    names.push_back({child.mdl, prefix + "$sum-" + std::to_string(i - generic.children.max_used())});
                }
            });
        }
        check(names.size() == sim.models.size(), "Incomplete model map: " + std::to_string(names.size()) +
              " mapped out of " + std::to_string(sim.models.size()));
        std::ranges::sort(names, {}, &trace_model::path);
        std::map<std::string, channel_data*> channels;
        for (std::size_t i = 0; i < sink.grid.channels.size(); ++i)
            channels.emplace(sink.grid.channels[i].path, &sink.data[i]);
        for (const auto& entry : names) {
            check(by_id.emplace(entry.id, entry.path).second, "Duplicate atom");
            auto& mdl = sim.models.get(entry.id);
            irt::dispatch(mdl, [&](auto& dyn) {
                if constexpr (irt::has_output_port<std::remove_reference_t<decltype(dyn)>>) {
                    for (int p = 0; p < irt::length(dyn.y); ++p)
                        if (irt::is_defined(dyn.y[p]))
                            outputs.emplace(dyn.y[p], port_name{entry.path, p});
                }
                if constexpr (irt::has_input_port<std::remove_reference_t<decltype(dyn)>>) {
                    for (int p = 0; p < irt::length(dyn.x); ++p)
                        inputs.emplace(&dyn.x[p], port_name{entry.path, p});
                }
                if constexpr (std::is_same_v<std::remove_reference_t<decltype(dyn)>, irt::qss3_gain>) {
                    const auto channel = channels.find(entry.path);
                    if (channel != channels.end()) {
                        channel->second->gain = dyn.k;
                        gain_inputs.emplace(&dyn.x[0], channel->second);
                    }
                    if (added(entry.path))
                        check(dyn.k == 1. && !irt::is_defined(dyn.y[0]), "Gain must be terminal and unitary");
                }
            });
        }
        std::vector<std::string> wires;
        for (const auto& [id, source] : outputs) {
            sim.output_ports.get(id).for_each(sim.models, sim.nodes, [&](auto&, auto destination, int port) {
                wires.push_back(source.path + ',' + std::to_string(source.number) + ',' +
                                by_id.at(destination) + ',' + std::to_string(port));
            });
        }
        std::ranges::sort(wires);
        for (const auto& wire : wires)
            out << "wire," << wire << '\n';
    }

    void step(std::uint64_t step, double day)
    {
        const auto line = [&](const char* kind, const std::string& path) {
            out << kind << ',' << step << ',' << day << ',' << path;
        };
        for (const auto id : sim.immediate_models) {
            line("imminent", by_id.at(id));
            out << '\n';
        }
        for (std::size_t i = 0; i < sim.active_output_ports.size(); ++i) {
            const auto& port = outputs.at(sim.active_output_ports[i]);
            line("message", port.path);
            out << ',' << port.number;
            write_coefficients(out, sim.active_output_messages[i]);
            out << '\n';
        }
        for (const auto& delivery : sim.deliveries) {
            const auto& destination = inputs.at(delivery.port);
            const auto& origin = outputs.at(sim.active_output_ports[delivery.message]);
            const auto& msg = sim.active_output_messages[delivery.message];
            line("delivery", destination.path);
            out << ',' << destination.number << ',' << origin.path << ',' << origin.number;
            write_coefficients(out, msg);
            out << '\n';
            if (const auto channel = gain_inputs.find(delivery.port); channel != gain_inputs.end())
                channel->second->inputs.emplace_back(day, coefficients{msg[0], msg[1], msg[2]});
        }
        for (const auto type : sim.transitions.types())
            for (const auto id : sim.transitions.models(type)) {
                line("transition", by_id.at(id));
                out << ',' << static_cast<unsigned>(irt::ordinal(type)) << '\n';
            }
    }

    void stabilized(double day)
    {
        std::uint64_t digest = 14695981039346656037ull;
        const auto bits = [&](std::uint64_t value) { digest = (digest ^ value) * 1099511628211ull; };
        const auto real = [&](double value) { bits(std::bit_cast<std::uint64_t>(value)); };
        for (const auto& [id, path] : names) {
            if (added(path))
                continue;
            const auto& mdl = sim.models.get(id);
            real(mdl.tl); real(mdl.tn); real(mdl.absolute_tn);
            bits(irt::ordinal(mdl.type));
            irt::dispatch(mdl, [&](const auto& dyn) {
                using D = std::remove_cvref_t<decltype(dyn)>;
                if constexpr (std::is_same_v<D, irt::qss3_integrator>) {
                    for (const auto value : {dyn.dQ, dyn.X, dyn.u, dyn.mu, dyn.pu, dyn.q, dyn.mq, dyn.pq,
                                            dyn.sigma, dyn.physical_origin, dyn.physical_deadline})
                        real(value);
                    bits(dyn.reply_count);
                    const auto raw = dyn.observation(day, day - mdl.tl);
                    out << "biomass," << day << ',' << path << ',' << raw.value << '\n';
                } else if constexpr (std::is_same_v<D, irt::constant>) {
                    real(dyn.value); real(dyn.offset); real(dyn.sigma);
                    bits(irt::ordinal(dyn.type)); bits(dyn.port);
                } else if constexpr (std::is_same_v<D, irt::qss3_gain> || std::is_same_v<D, irt::qss3_square>) {
                    for (const auto value : dyn.value)
                        real(value);
                    real(dyn.sigma);
                    if constexpr (std::is_same_v<D, irt::qss3_gain>)
                        real(dyn.k);
                } else if constexpr (std::is_same_v<D, irt::qss3_sum_2> || std::is_same_v<D, irt::qss3_sum_4> ||
                                     std::is_same_v<D, irt::qss3_wsum_2> || std::is_same_v<D, irt::qss3_multiplier> ||
                                     std::is_same_v<D, irt::qss3_division>) {
                    for (const auto value : dyn.values)
                        real(value);
                    real(dyn.sigma);
                    if constexpr (std::is_same_v<D, irt::qss3_wsum_2>)
                        for (const auto value : dyn.input_coeffs)
                            real(value);
                } else {
                    throw std::runtime_error("Unhandled state for " + path);
                }
            });
        }
        out << "stable," << day << ',' << digest << '\n';
    }

private:
    irt::simulation& sim;
    capture& sink;
    std::ostream& out;
    std::vector<trace_model> names;
    std::unordered_map<irt::model_id, std::string> by_id;
    std::map<irt::output_port_id, port_name> outputs;
    std::unordered_map<const irt::input_port*, port_name> inputs;
    std::unordered_map<const irt::input_port*, channel_data*> gain_inputs;
};

int run(std::string_view mode, std::string_view scenario, const char* root, const char* trace_path)
{
    const bool baseline = mode == "baseline";
    check(baseline || mode == "silent" || mode == "full" || mode == "replace", "Unknown configuration");
    const bool pure = scenario == "pure";
    check(pure || scenario == "logistic", "Unknown scenario");
    const int horizon = pure ? 1000 : 300;
    const auto assets = std::filesystem::absolute(root);
    const auto registry = irt::path((assets / "components").generic_string());
    const auto project_file = irt::path((assets / (pure ? "WeightedPure.pirt" : "Weighted.pirt")).generic_string());
    std::ofstream out;
    if (trace_path) {
        check(!std::filesystem::exists(trace_path), "Trace already exists");
        out.open(trace_path);
        check(out.good(), "Cannot open trace");
        out << std::setprecision(17);
    }
    const auto started = clock_type::now();
    irt::journal_scope journal;
    irt::modeling modeling;
    irt::project project;
    modeling.files.write([&](auto& files) {
        auto& directory = files.registred_paths.alloc();
        directory.name = "user";
        directory.path = registry;
        files.recorded_paths.emplace_back(files.registred_paths.get_id(directory));
    });
    require_native(modeling.fill_components(), "Scan registry");
    auto file = irt::file::open(project_file, irt::file_mode(irt::file_open_options::read));
    require_native(file, "Open project");
    require_native(modeling.ids.read([&](const auto& ids, auto) {
        return modeling.files.read([&](const auto& files, auto) {
            return irt::load_project(project, files, ids, *file, project_file.sv());
        });
    }), "Load project");
    auto& sim = project.sim;
    check(sim.limits.begin() == 0 && sim.limits.end() == horizon, "Wrong horizon");
    check(sim.models.size() == (baseline ? 203u : 232u), "Wrong expanded model count");
    check(project.variable_observers.size() == 1, "Wrong observation group count");
    auto& group = *project.variable_observers.begin();
    check(group.size() == (baseline ? 82u : 111u), "Wrong project observation count");
    check(group.timestep.to_double() == .01, "Wrong resampling period");
    const auto resolve = [&](std::string_view instance, std::string_view atom) {
        irt::unique_id_path path;
        path.emplace_back("root");
        path.emplace_back(instance);
        path.emplace_back(atom);
        const auto target = project.get_model_path(path);
        check(target.has_value(), "Missing atom " + path_of(instance, atom));
        return *target;
    };
    grid_sink grid(horizon * samples_per_day);
    const auto subscribe = [&](std::string_view instance, std::string_view atom) {
        const auto [tree, id] = resolve(instance, atom);
        const auto old = group.find(tree, id);
        check(group.exists(old), "Missing project subscription " + path_of(instance, atom));
        const auto path = path_of(instance, atom);
        if ((mode == "silent" && added(path)) || (mode == "replace" && corrected_source(path))) {
            group.erase(tree, id);
        } else {
            grid.add(project, group, instance, atom);
            check(grid.channels.back().subscription == old, "Subscription replaced");
        }
    };
    for (const auto cell : cells) {
        for (const auto atom : cell_outputs)
            subscribe(cell, atom);
        if (!baseline) {
            subscribe(cell, "obs_growth");
            subscribe(cell, "obs_derivative");
        }
    }
    for (const auto edge : edges) {
        for (const auto atom : edge_outputs)
            subscribe(edge, atom);
        if (!baseline)
            subscribe(edge, "obs_flux");
    }
    check(group.size() == grid.channels.size(), "Unexpected subscription");
    require_native(project.simulation_init(modeling), "Initialize project");
    grid.bind(group);
    capture observations(grid, group, trace_path ? &out : nullptr);

    const auto model = [&](auto instance, auto atom) -> irt::model& { return sim.models.get(resolve(instance, atom).second); };
    if (trace_path) {
        for (const auto cell : cells) {
            const auto& b = irt::get_dyn<irt::qss3_integrator>(model(cell, "B"));
            const auto area = irt::get_dyn<irt::constant>(model(cell, "A")).value;
            const auto r = irt::get_dyn<irt::constant>(model(cell, "r")).value;
            const auto kappa = irt::get_dyn<irt::constant>(model(cell, "kappa")).value;
            const auto k = irt::get_dyn<irt::qss3_gain>(model(cell, "density")).k;
            check(b.dQ == .001 && k == 1. / area && r == (pure ? 0. : .1), "Wrong parameters");
            out << "cell," << cell << ',' << area << ',' << b.X << ',' << b.dQ << ','
                << r << ',' << kappa << ',' << k << '\n';
        }
        for (const auto edge : edges)
            out << "conductance," << edge << ',' << irt::get_dyn<irt::constant>(model(edge, "G")).value << '\n';
    }

    irt::simulation_player player(sim);
    player.set_observation_sink(&observations);
    require_native(player.keep_history(false), "Disable history");
    std::optional<devs_trace> trace;
    if (trace_path)
        trace.emplace(project, modeling, observations, out);
    const auto prepared = clock_type::now();
    require_native(player.start(), "Start player");
    std::uint64_t microsteps = 0, imminent = 0, messages = 0, deliveries = 0, transitions = 0, dates = 0;
    while (!player.finished()) {
        if (!trace) {
            require_native(player.advance(std::chrono::milliseconds(100)), "Advance player");
            continue;
        }
        require_native(player.step_forward(), "Advance microstep");
        if (sim.immediate_models.empty())
            continue; // Only the clock advanced to the horizon.
        const auto day = sim.current_time();
        ++microsteps;
        imminent += sim.immediate_models.size();
        messages += sim.active_output_messages.size();
        deliveries += sim.deliveries.size();
        for (const auto type : sim.transitions.types())
            transitions += sim.transitions.models(type).size();
        trace->step(player.step(), day);
        if (player.next_time() != day) {
            trace->stabilized(day);
            ++dates;
        }
    }
    check(sim.current_time() == horizon, "Incorrect final time");
    for (auto& channel : grid.channels)
        channel.fill_before(horizon + 2 * alignment_epsilon);
    const auto finished = clock_type::now();
    for (const auto& channel : grid.channels)
        check(channel.last_raw_time == horizon && std::ranges::all_of(channel.values, [](double v) { return std::isfinite(v); }),
              "Incomplete observation " + channel.path);
    if (trace) {
        trace->stabilized(horizon);
        out.close();
        check(out.good(), "Trace failed to write");
    }

    rapidjson::OStreamWrapper stream(std::cout);
    rapidjson::Writer<rapidjson::OStreamWrapper> writer(stream);
    writer.StartObject();
    writer.Key("scenario"); writer.String(scenario.data(), static_cast<rapidjson::SizeType>(scenario.size()));
    writer.Key("mode"); writer.String(mode.data(), static_cast<rapidjson::SizeType>(mode.size()));
    writer.Key("endDay"); writer.Int(horizon);
    writer.Key("frameCount"); writer.Int(horizon * samples_per_day + 1);
    writer.Key("declared"); writer.Int(baseline ? 185 : 214);
    writer.Key("expanded"); writer.Uint64(sim.models.size());
    writer.Key("subscriptions"); writer.Uint64(grid.channels.size());
    writer.Key("steps"); writer.Uint64(player.step());
    writer.Key("prepareMs"); writer.Double(std::chrono::duration<double, std::milli>(prepared - started).count());
    writer.Key("simulationMs"); writer.Double(std::chrono::duration<double, std::milli>(finished - prepared).count());
    writer.Key("volumes"); writer.StartObject();
    for (std::size_t i = 0; i < grid.channels.size(); ++i) {
        writer.Key(grid.channels[i].path.c_str()); writer.StartArray();
        writer.Uint64(observations.data[i].raw_count);
        writer.Uint64(observations.data[i].publications);
        writer.EndArray();
    }
    writer.EndObject();
    if (trace) {
        writer.Key("events"); writer.StartObject();
        writer.Key("microsteps"); writer.Uint64(microsteps);
        writer.Key("dates"); writer.Uint64(dates);
        writer.Key("imminent"); writer.Uint64(imminent);
        writer.Key("transitions"); writer.Uint64(transitions);
        writer.Key("messages"); writer.Uint64(messages);
        writer.Key("deliveries"); writer.Uint64(deliveries);
        writer.EndObject();
        writer.Key("observations"); writer.StartObject();
        for (const auto& channel : grid.channels) {
            writer.Key(channel.path.c_str()); writer.StartArray();
            for (const auto value : channel.values)
                writer.Double(value);
            writer.EndArray();
        }
        writer.EndObject();
        writer.Key("polynomialChecks"); writer.StartObject();
        for (std::size_t i = 0; i < grid.channels.size(); ++i) {
            const auto& channel = observations.data[i];
            if (std::isfinite(channel.gain)) {
                writer.Key(grid.channels[i].path.c_str());
                validate_gain(writer, channel, grid.channels[i], horizon);
            }
        }
        writer.EndObject();
    }
    writer.EndObject();
    return std::cout ? 0 : 3;
}

#include "minimal.hpp"
} // namespace

int main(int argc, char** argv)
{
    try {
        if (argc == 2 && std::string_view(argv[1]) == "minimal") {
            minimal();
            return std::cout ? 0 : 3;
        }
        check(argc == 4 || argc == 5,
              "Usage: probe minimal | probe baseline|silent|full|replace pure|logistic registry [new-trace.csv]");
        return run(argv[1], argv[2], argv[3], argc == 5 ? argv[4] : nullptr);
    } catch (const std::exception& e) {
        std::cerr << e.what() << '\n';
        return 2;
    }
}
