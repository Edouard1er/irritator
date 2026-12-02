// Distributed under the Boost Software License, Version 1.0.
// Included by the local proof executable in the generic graph implementation.

struct sequence_digest {
    std::uint64_t value = 0xcbf29ce484222325ULL;

    void add(std::uint64_t word)
    {
        value = (value ^ word) * 0x100000001b3ULL;
    }

    void write(json_writer& writer) const
    {
        std::ostringstream hex;
        hex << std::hex << std::setw(16) << std::setfill('0') << value;
        writer.String(hex.str().c_str());
    }
};

void load_exported_project(irt::modeling& modeling, irt::project& project, const char* directory)
{
    irt::path assets(directory);
    load_registry(modeling, assets);
    assets /= project_file;
    auto file = irt::file::open(assets, irt::file_mode(irt::file_open_options::read));
    require_native(file, "NATIVE_PROJECT_LOAD_ERROR", "Open exported PIRT");
    const auto status = modeling.ids.read([&](const auto& ids, auto) {
        return modeling.files.read([&](const auto& files, auto) {
            return irt::load_project(project, files, ids, *file, assets.sv());
        });
    });
    require_native(status, "NATIVE_PROJECT_LOAD_ERROR", "Read exported PIRT");
}

using parameter_record = std::tuple<std::string, double, double>;

std::vector<parameter_record> native_parameters(irt::project& project, const configuration& config, bool initialized)
{
    std::vector<parameter_record> records;
    const auto record = [&](const std::string& id, const char* atom) {
        const auto& reals = instance_parameter(project, id, atom).reals;
        double first = reals[0];
        double second = reals[1];
        if (initialized) {
            const auto& mdl = project.sim.models.get(resolve_model(project, id, atom).second);
            switch (mdl.type) {
            case irt::dynamics_type::qss3_integrator:
                first = irt::get_dyn<irt::qss3_integrator>(mdl).X;
                second = irt::get_dyn<irt::qss3_integrator>(mdl).dQ;
                break;
            case irt::dynamics_type::qss3_gain: first = irt::get_dyn<irt::qss3_gain>(mdl).k; break;
            case irt::dynamics_type::constant: first = irt::get_dyn<irt::constant>(mdl).value; break;
            default: throw std::logic_error("Unexpected hydrated probe parameter type");
            }
            if (first != reals[0] || second != reals[1])
                throw std::logic_error("Native model parameter differs from project parameter");
        }
        records.emplace_back(series_path(id, atom), first, second);
    };
    for (const auto& cell : config.populations)
        for (const auto* atom : {"B", "A", "r", "kappa", "density"})
            record(cell.id, atom);
    for (const auto& edge : config.edges)
        record(edge.id, "G");
    return records;
}

void write_parameters(json_writer& writer, const std::vector<parameter_record>& records)
{
    writer.StartObject();
    for (const auto& [path, first, second] : records) {
        writer.Key(path.c_str()); writer.StartArray();
        for (double value : {first, second}) {
            std::ostringstream hex;
            hex << std::hex << std::setw(16) << std::setfill('0') << std::bit_cast<std::uint64_t>(value);
            writer.String(hex.str().c_str());
        }
        writer.EndArray();
    }
    writer.EndObject();
}

struct polynomial {
    double origin, value, a, b, c;

    double at(double time) const
    {
        const auto dt = time - origin;
        return value + dt * (a + dt * (b + dt * c));
    }
};

struct monitored_model {
    const irt::model* mdl;
    std::string path;
    polynomial segment{};
    double minimum = std::numeric_limits<double>::infinity();
    double minimum_day = 0;
    std::uint64_t segments = 0;
    std::uint64_t negative_segments = 0;
    double day = -1;
    double exact_value = 0;
    double next_day = 0;
    polynomial at_target{};
    double target_next_day = 0;
    std::optional<irt::resampled_sample> minimum_publication;
    std::uint64_t negative_publications = 0;
    std::optional<irt::raw_sample> raw_before;
    std::optional<irt::raw_sample> raw_after;
    std::optional<irt::resampled_sample> point_before;
    std::vector<irt::raw_sample> raw_window;
    std::vector<irt::resampled_sample> point_window;

    polynomial read() const
    {
        if (mdl->type == irt::dynamics_type::qss3_integrator) {
            const auto& d = irt::get_dyn<irt::qss3_integrator>(*mdl);
            return {d.physical_origin, d.X, d.u, d.mu / 2, d.pu / 3};
        }
        const auto& d = irt::get_dyn<irt::qss3_gain>(*mdl);
        return {mdl->tl, d.k * d.value[0], d.k * d.value[1], d.k * d.value[2], 0};
    }

    void close_segment(double begin, double end)
    {
        auto lowest = std::numeric_limits<double>::infinity();
        const auto check = [&](double at) {
            if (at < begin || at > end)
                return;
            const auto value = segment.at(at);
            if (!std::isfinite(value))
                throw std::runtime_error("Nonfinite QSS polynomial at " + path);
            lowest = std::min(lowest, value);
            if (value < minimum) {
                minimum = value;
                minimum_day = at;
            }
        };
        check(begin);
        check(end);
        const auto a = 3 * segment.c;
        const auto b = 2 * segment.b;
        const auto c = segment.a;
        if (a != 0) {
            const auto discriminant = b*b - 4*a*c;
            if (discriminant >= 0) {
                const auto numerator = -0.5 * (b + std::copysign(std::sqrt(discriminant), b));
                check(segment.origin + numerator / a);
                if (numerator != 0)
                    check(segment.origin + c / numerator);
            }
        } else if (b != 0) {
            check(segment.origin - c / b);
        }
        ++segments;
        negative_segments += lowest < 0;
        if (begin <= day && day <= end) {
            exact_value = segment.at(day);
            at_target = segment;
            target_next_day = next_day;
        }
    }
};

constexpr double trace_radius = 0.011;

class gui_probe_sink final : public irt::observation_sink {
public:
    explicit gui_probe_sink(grid_sink& grid, double period) : grid(grid), period(period) {}

    irt::status consume(const irt::observation_batch& batch) noexcept override
    {
        if (batch.sampler.time_step() != period)
            return irt::make_error(irt::simulation_errc::range_error);
        const auto flux = fluxes.find(batch.obs.model());
        if (flux != fluxes.end()) {
            auto& series = flux->second;
            try {
                for (const auto& p : batch.points) {
                    if (p.value == 0)
                        continue;
                    if (series.last && std::signbit(series.last->value) != std::signbit(p.value))
                        series.crossings.push_back({series.last->t, p.t});
                    series.last = p;
                }
            } catch (const std::bad_alloc&) {
                return irt::make_error(irt::simulation_errc::memory_error);
            }
        }
        const auto found = monitored.find(batch.obs.model());
        if (found != monitored.end()) {
            auto& m = found->second;
            for (const auto& point : batch.points) {
                if (!m.minimum_publication || point.value < m.minimum_publication->value)
                    m.minimum_publication = point;
                m.negative_publications += point.value < 0;
            }
            if (m.day < 0)
                return grid.consume(batch);
            try {
                for (const auto& raw : batch.raws) {
                    if (raw.t < m.day - trace_radius)
                        m.raw_before = raw;
                    else if (raw.t <= m.day + trace_radius)
                        m.raw_window.push_back(raw);
                    else if (!m.raw_after)
                        m.raw_after = raw;
                }
                for (const auto& point : batch.points) {
                    if (point.t < m.day - trace_radius)
                        m.point_before = point;
                    else if (point.t <= m.day + trace_radius)
                        m.point_window.push_back(point);
                }
            } catch (const std::bad_alloc&) {
                return irt::make_error(irt::simulation_errc::memory_error);
            }
        }
        return grid.consume(batch);
    }

    void rewind(const irt::simulation& sim) noexcept override { grid.rewind(sim); }

    std::unordered_map<irt::model_id, monitored_model> monitored;
    struct flux_series {
        std::string path;
        std::optional<irt::resampled_sample> last;
        std::vector<std::array<double, 2>> crossings;
    };
    std::unordered_map<irt::model_id, flux_series> fluxes;

private:
    grid_sink& grid;
    double period;
};

void write_nonfinite_as_null(json_writer& writer, double x)
{
    if (std::isfinite(x)) writer.Double(x);
    else writer.Null();
}

void write_monitor(json_writer& writer, const monitored_model& m)
{
    writer.Key(m.path.c_str()); writer.StartObject();
    writer.Key("minimum"); writer.Double(m.minimum);
    writer.Key("minimumDay"); writer.Double(m.minimum_day);
    writer.Key("segments"); writer.Uint64(m.segments);
    writer.Key("negativeSegments"); writer.Uint64(m.negative_segments);
    writer.Key("negativePublications"); writer.Uint64(m.negative_publications);
    if (m.minimum_publication) {
        writer.Key("minimumPublication"); writer.Double(m.minimum_publication->value);
        writer.Key("minimumPublicationDay"); writer.Double(m.minimum_publication->t);
    }
    if (m.day >= 0) {
        writer.Key("targetDay"); writer.Double(m.day);
        writer.Key("stateAtTarget"); writer.Double(m.exact_value);
        writer.Key("activePolynomial"); writer.StartArray();
        for (const auto x : {m.at_target.origin, m.at_target.value, m.at_target.a, m.at_target.b, m.at_target.c})
            writer.Double(x);
        writer.EndArray();
        writer.Key("nextDayAtTarget"); write_nonfinite_as_null(writer, m.target_next_day);
        const auto raw = [&](const irt::raw_sample& point) {
            writer.StartArray();
            for (const auto value : {point.t, point.value, point.slope, point.curvature}) writer.Double(value);
            writer.EndArray();
        };
        writer.Key("raw"); writer.StartArray();
        if (m.raw_before) raw(*m.raw_before);
        for (const auto& point : m.raw_window) raw(point);
        if (m.raw_after) raw(*m.raw_after);
        writer.EndArray();
        const auto point = [&](const irt::resampled_sample& p) {
            writer.StartArray(); writer.Double(p.t); writer.Double(p.value); writer.EndArray();
        };
        writer.Key("published"); writer.StartArray();
        if (m.point_before) point(*m.point_before);
        for (const auto& p : m.point_window) point(p);
        writer.EndArray();
    }
    writer.EndObject();
}

void write_transition(json_writer& writer, const monitored_model& m, double time, std::uint64_t step)
{
    writer.StartObject();
    writer.Key("path"); writer.String(m.path.c_str());
    writer.Key("day"); writer.Double(time);
    writer.Key("step"); writer.Uint64(step);
    writer.Key("polynomial"); writer.StartArray();
    for (const auto x : {m.segment.origin, m.segment.value, m.segment.a, m.segment.b, m.segment.c})
        writer.Double(x);
    writer.EndArray();
    writer.Key("nextDay"); write_nonfinite_as_null(writer, m.mdl->tn);
    if (m.mdl->type == irt::dynamics_type::qss3_integrator) {
        const auto& b = irt::get_dyn<irt::qss3_integrator>(*m.mdl);
        writer.Key("internalQ"); writer.StartArray();
        for (const auto x : {b.q, b.mq, b.pq}) writer.Double(x);
        writer.EndArray();
        writer.Key("physicalDeadline"); write_nonfinite_as_null(writer, b.physical_deadline);
    }
    writer.EndObject();
}

struct traced_port {
    std::string cell;
    std::string path;
    double day;
    struct emission {
        double day;
        std::uint64_t step;
        irt::message coefficients;
    };
    std::optional<emission> before;
    std::optional<emission> after;
};

void write_emission(json_writer& writer, const traced_port& target, const traced_port::emission& value)
{
    writer.StartObject();
    writer.Key("cell"); writer.String(target.cell.c_str());
    writer.Key("path"); writer.String(target.path.c_str());
    writer.Key("day"); writer.Double(value.day);
    writer.Key("step"); writer.Uint64(value.step);
    writer.Key("message"); writer.StartArray();
    for (const auto x : value.coefficients) writer.Double(x);
    writer.EndArray(); writer.EndObject();
}

int probe_graph(const Value& request, const Value& options)
{
    fields(options, {"projectDirectory", "parameters", "nativeCentidays", "traceDays"});
    const auto& folder = options["projectDirectory"];
    const auto& mode = options["parameters"];
    const auto& trace = options["traceDays"];
    const auto native_centidays = number(options["nativeCentidays"], 1, 10, "nativeCentidays");
    if (!folder.IsString() || (mode != "request" && mode != "native") || !trace.IsObject() ||
        (native_centidays != 1 && native_centidays != 2 && native_centidays != 5 && native_centidays != 10))
        throw std::invalid_argument("Invalid Guiers probe options");
    const bool from_request = mode == "request";
    if (!from_request && folder.GetStringLength() == 0)
        throw std::invalid_argument("Native parameter replay requires an exported PIRT directory");
    const int centidays = static_cast<int>(native_centidays);
    const auto period = static_cast<double>(centidays) / 100;
    rapidjson::Document copy;
    copy.CopyFrom(request, copy.GetAllocator());
    auto config = read_configuration(copy, centidays);

    irt::journal_scope journal;
    irt::modeling modeling;
    irt::project project;
    if (folder.GetStringLength() != 0) {
        load_exported_project(modeling, project, folder.GetString());
    } else {
        rapidjson::StringBuffer graph, pirt;
        json_writer graph_writer(graph), pirt_writer(pirt);
        write_irt(graph_writer, config);
        write_pirt(pirt_writer, config);
        load_registry(modeling, find_assets(true));
        load_graph(modeling, project, {graph.GetString(), graph.GetSize()}, {pirt.GetString(), pirt.GetSize()});
    }
    const auto loaded = native_parameters(project, config, false);
    if (from_request)
        apply_parameters(project, config);

    const int intervals = config.end_day * config.samples_per_day;
    grid_sink grid(intervals, config.samples_per_day, true);
    gui_probe_sink sink(grid, period);
    if (project.variable_observers.size() != 1)
        throw std::runtime_error("Expected one native variable observer group");
    auto& group = *project.variable_observers.begin();
    group.timestep = irt::fraction(centidays, 100);
    for_outputs(config, [&](const auto& instance, const auto output) {
        grid.add(project, group, instance, output, true);
        if (output.logical == "flux") {
            const auto id = resolve_model(project, instance, output.gain_source).second;
            sink.fluxes.emplace(id, gui_probe_sink::flux_series{series_path(instance, output.logical)});
        }
    });
    if (group.size() != grid.channels.size() || project.sim.limits.begin() != 0 ||
        project.sim.limits.end() != config.end_day || group.timestep.to_double() != period)
        throw std::runtime_error("Exported observations, horizon or timestep differ from the probe");
    require_native(project.simulation_init(modeling), "INITIALIZATION_ERROR", "Initialize the probe project");
    const auto hydrated = native_parameters(project, config, true);
    if (!from_request && hydrated != loaded)
        throw std::runtime_error("Hydration changed the parameters read from the PIRT");
    int coupling_count = 0;
    if (from_request)
        verify_project(project, config, coupling_count);

    auto& sim = project.sim;
    sequence_digest model_order, connection_order, events, messages;
    int counted_connections = 0;
    for (const auto& mdl : sim.models) {
        model_order.add(irt::ordinal(sim.models.get_id(mdl)));
        model_order.add(irt::ordinal(mdl.type));
        irt::dispatch(mdl, [&](const auto& dyn) {
            if constexpr (irt::has_output_port<std::remove_cvref_t<decltype(dyn)>>) {
                connection_order.add(irt::ordinal(sim.models.get_id(mdl)));
                for (const auto output : dyn.y) {
                    connection_order.add(irt::ordinal(output));
                    sim.for_each(output, [&](const auto& destination, int port) {
                        ++counted_connections;
                        connection_order.add(irt::ordinal(sim.models.get_id(destination)));
                        connection_order.add(port);
                    });
                }
            }
        });
    }
    if (from_request && counted_connections != coupling_count)
        throw std::runtime_error("Unexpected connection count in probe");

    std::unordered_map<irt::output_port_id, std::vector<traced_port>> traced_ports;
    const auto add_port = [&](const std::string& instance, const char* atom, const std::string& cell, double day) {
        const auto& mdl = sim.models.get(resolve_model(project, instance, atom).second);
        irt::dispatch(mdl, [&](const auto& dyn) {
            if constexpr (irt::has_output_port<std::remove_cvref_t<decltype(dyn)>>)
                traced_ports[dyn.y[0]].push_back({cell, series_path(instance, atom), day});
        });
    };
    for (const auto& cell : config.populations) {
        const auto trace_day = trace.FindMember(cell.id.c_str());
        double day = -1;
        if (trace_day != trace.MemberEnd()) {
            day = number(trace_day->value, 0, config.end_day, "trace day");
            for (const auto* atom : {"B", "density", "diffusion", "derivative", "growth"})
                add_port(cell.id, atom, cell.id, day);
        }
        for (const auto* atom : {"B", "density"}) {
            const auto id = resolve_model(project, cell.id, atom).second;
            auto& m = sink.monitored.emplace(id, monitored_model{&sim.models.get(id), series_path(cell.id, atom)}).first->second;
            m.day = day;
        }
    }
    for (const auto& edge : config.edges) {
        for (const auto [cell, atom] : {std::pair{edge.first, "reverse"}, std::pair{edge.second, "flux"}}) {
            const auto& id = config.populations[cell].id;
            const auto target = trace.FindMember(id.c_str());
            if (target != trace.MemberEnd())
                add_port(edge.id, atom, id, target->value.GetDouble());
        }
    }

    grid.bind(group);
    irt::simulation_player player(sim);
    player.set_observation_sink(&sink);
    require_native(player.keep_history(false), "INITIALIZATION_ERROR", "Configure the probe player");
    require_native(player.start(), "INITIALIZATION_ERROR", "Start the probe player");
    for (auto& [id, monitor] : sink.monitored) {
        monitor.segment = monitor.read();
        monitor.next_day = monitor.mdl->tn;
    }

    rapidjson::StringBuffer trace_json;
    json_writer trace_writer(trace_json);
    trace_writer.StartArray();
    while (!player.finished()) {
        if (player.step() >= qualification_step_budget)
            throw std::runtime_error("Guiers probe reached the 1,000,000 step limit");
        const auto status = player.step_forward();
        if (grid.exceeded_budget() != grid_sink::budget::available)
            throw std::runtime_error("Guiers probe reached an observation budget");
        require_native(status, "EXECUTION_ERROR", "Advance the probe player");
        const auto time = player.current_time();
        events.add(std::bit_cast<std::uint64_t>(time));
        events.add(sim.immediate_models.size());
        for (const auto id : sim.immediate_models)
            events.add(irt::ordinal(id));
        if (sim.immediate_models.empty())
            continue;
        for (const auto type : sim.transitions.types()) {
            events.add(irt::ordinal(type));
            events.add(sim.transitions.models(type).size());
            for (const auto id : sim.transitions.models(type)) {
                events.add(irt::ordinal(id));
                if (type != irt::dynamics_type::qss3_gain && type != irt::dynamics_type::qss3_integrator)
                    continue;
                const auto found = sink.monitored.find(id);
                if (found == sink.monitored.end())
                    continue;
                auto& m = found->second;
                m.close_segment(m.segment.origin, time);
                m.segment = m.read();
                m.next_day = m.mdl->tn;
                if (m.day >= 0 && std::abs(time - m.day) <= trace_radius)
                    write_transition(trace_writer, m, time, player.step());
            }
        }
        messages.add(sim.active_output_ports.size());
        for (std::size_t i = 0; i < sim.active_output_ports.size(); ++i) {
            const auto port = sim.active_output_ports[i];
            const auto& values = sim.active_output_messages[i];
            messages.add(irt::ordinal(port));
            for (const auto value : values) messages.add(std::bit_cast<std::uint64_t>(value));
            const auto targets = traced_ports.find(port);
            if (targets == traced_ports.end())
                continue;
            for (auto& target : targets->second) {
                const traced_port::emission emission{time, player.step(), values};
                if (time < target.day - trace_radius)
                    target.before = emission;
                else if (time <= target.day + trace_radius)
                    write_emission(trace_writer, target, emission);
                else if (!target.after)
                    target.after = emission;
            }
        }
    }
    trace_writer.EndArray();
    if (player.current_time() != config.end_day)
        throw std::runtime_error("Guiers probe did not reach the requested horizon");
    for (auto& [id, monitor] : sink.monitored)
        monitor.close_segment(monitor.segment.origin, player.current_time());
    finish_grid(grid, config.end_day);

    rapidjson::StringBuffer result;
    json_writer writer(result);
    writer.StartObject();
    writer.Key("frameCount"); writer.Int(intervals + 1);
    writer.Key("endDay"); writer.Int(config.end_day);
    writer.Key("nativeStepDay"); writer.Double(period);
    writer.Key("sampleStepDay"); writer.Double(1.0 / config.samples_per_day);
    writer.Key("steps"); writer.Uint64(player.step());
    writer.Key("rawCount"); writer.Uint64(grid.raw_count);
    writer.Key("publicationCount"); writer.Uint64(grid.publication_count);
    writer.Key("couplingCount"); writer.Int(counted_connections);
    writer.Key("modelOrder"); model_order.write(writer);
    writer.Key("connectionOrder"); connection_order.write(writer);
    writer.Key("eventOrder"); events.write(writer);
    writer.Key("messages"); messages.write(writer);
    writer.Key("loadedParameters"); write_parameters(writer, loaded);
    writer.Key("hydratedParameters"); write_parameters(writer, hydrated);
    writer.Key("polynomials"); writer.StartObject();
    for (const auto& [id, monitor] : sink.monitored) write_monitor(writer, monitor);
    writer.EndObject();
    writer.Key("microsteps"); writer.RawValue(trace_json.GetString(), trace_json.GetSize(), rapidjson::kArrayType);
    writer.Key("bracketingMessages"); writer.StartArray();
    for (const auto& [port, targets] : traced_ports)
        for (const auto& target : targets) {
            if (target.before) write_emission(writer, target, *target.before);
            if (target.after) write_emission(writer, target, *target.after);
        }
    writer.EndArray();
    writer.Key("fluxSignChangeBrackets"); writer.StartObject();
    for (const auto& [id, flux] : sink.fluxes) {
        writer.Key(flux.path.c_str()); writer.StartArray();
        for (const auto& bracket : flux.crossings) {
            writer.StartArray(); writer.Double(bracket[0]); writer.Double(bracket[1]); writer.EndArray();
        }
        writer.EndArray();
    }
    writer.EndObject();
    write_grid(writer, grid);
    writer.EndObject();
    return output_json(result);
}
