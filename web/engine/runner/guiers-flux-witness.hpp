// Distributed under the Boost Software License, Version 1.0.
// Local qualification only. This records emissions from the actual coordinator.

class flux_witness {
public:
    flux_witness(const irt::simulation& sim, const configuration& config,
                 const irt::project& project, bool capture)
    {
        for (const auto& mdl : sim.models) {
            if (mdl.type == irt::dynamics_type::state_observer || mdl.type == irt::dynamics_type::event_tag ||
                mdl.type == irt::dynamics_type::counter)
                continue;
            const auto model = sim.models.get_id(mdl);
            m_models.insert(model);
            irt::dispatch(mdl, [&](const auto& dyn) {
                if constexpr (irt::has_output_port<std::remove_cvref_t<decltype(dyn)>>)
                    for (const auto port : dyn.y)
                        if (irt::is_defined(port))
                            m_ports.insert(port);
            });
        }
        if (!capture)
            return;
        const auto track = [&](const std::string& instance, const char* atom) {
            const auto& mdl = sim.models.get(resolve_model(project, instance, atom).second);
            irt::output_port_id port{};
            irt::dispatch(mdl, [&](const auto& dyn) {
                if constexpr (irt::has_output_port<std::remove_cvref_t<decltype(dyn)>>)
                    port = dyn.y[0];
            });
            if (!irt::is_defined(port) || !m_recorded.emplace(port, m_series.size()).second)
                throw std::runtime_error("Missing or duplicate witness port");
            m_ports.insert(port);
            m_series.push_back({series_path(instance, atom), {}});
        };
        for (const auto& edge : config.edges)
            for (const auto* atom : {"flux", "reverse"})
                track(edge.id, atom);
        for (const auto& cell : config.populations)
            for (const auto* atom : {"diffusion", "derivative"})
                track(cell.id, atom);
    }

    void step(const irt::simulation& sim)
    {
        const double date = sim.current_time();
        ++m_steps;
        add(m_dates, date);
        std::uint64_t transitions = 0;
        for (const auto type : sim.transitions.types()) {
            for (const auto id : sim.transitions.models(type)) {
                if (!m_models.contains(id))
                    continue;
                ++transitions;
                m_transitions.add(static_cast<std::uint64_t>(type));
                m_transitions.add(irt::ordinal(id));
                const auto& model = sim.models.get(id);
                add(m_transitions, model.tl);
                add(m_transitions, model.tn);
                if (type == irt::dynamics_type::qss3_integrator) {
                    const auto& b = irt::get_dyn<irt::qss3_integrator>(model);
                    m_states.add(irt::ordinal(id));
                    for (const auto x : {b.X, b.q, b.u, b.mu, b.pu, b.mq, b.pq, b.dQ,
                                        b.sigma, b.physical_origin, b.physical_deadline})
                        add(m_states, x);
                }
            }
        }
        m_transitions.add(transitions);
        m_transition_count += transitions;
        std::uint64_t messages = 0;
        for (std::size_t i = 0; i < sim.active_output_ports.size(); ++i) {
            const auto port = sim.active_output_ports[i];
            if (!m_ports.contains(port))
                continue;
            const auto& message = sim.active_output_messages[i];
            ++messages;
            m_messages.add(irt::ordinal(port));
            for (const auto x : message)
                add(m_messages, x);
            if (const auto found = m_recorded.find(port); found != m_recorded.end()) {
                auto& segments = m_series[found->second].segments;
                const std::array<double, 4> sample{date, message[0], message[1], message[2]};
                if (!segments.empty() && segments.back()[0] == date)
                    segments.back() = sample;
                else
                    segments.push_back(sample);
            }
        }
        m_messages.add(messages);
        m_message_count += messages;
    }

    void write(json_writer& writer) const
    {
        writer.Key("trace"); writer.StartObject();
        writer.Key("steps"); writer.Uint64(m_steps);
        writer.Key("transitions"); writer.Uint64(m_transition_count);
        writer.Key("messages"); writer.Uint64(m_message_count);
        writer.Key("datesDigest"); m_dates.write(writer);
        writer.Key("transitionsDigest"); m_transitions.write(writer);
        writer.Key("statesAndDeadlinesDigest"); m_states.write(writer);
        writer.Key("messagesDigest"); m_messages.write(writer);
        writer.EndObject();
        writer.Key("emissions"); writer.StartObject();
        for (const auto& series : m_series) {
            writer.Key(series.path.c_str()); writer.StartArray();
            for (const auto& segment : series.segments) {
                writer.StartArray();
                for (const auto x : segment)
                    writer.Double(x);
                writer.EndArray();
            }
            writer.EndArray();
        }
        writer.EndObject();
    }

private:
    static void add(sequence_digest& digest, double value)
    {
        digest.add(std::bit_cast<std::uint64_t>(value));
    }

    struct emission_series {
        std::string path;
        std::vector<std::array<double, 4>> segments;
    };
    std::set<irt::model_id> m_models;
    std::set<irt::output_port_id> m_ports;
    std::unordered_map<irt::output_port_id, std::size_t> m_recorded;
    std::vector<emission_series> m_series;
    std::uint64_t m_steps = 0, m_transition_count = 0, m_message_count = 0;
    sequence_digest m_dates, m_transitions, m_states, m_messages;
};

int witness_guiers_flux(const Value& request, const Value& options)
{
    fields(options, {"datedFluxWitness"});
    if (!options["datedFluxWitness"].IsBool())
        throw std::invalid_argument("Expected a boolean datedFluxWitness");
    rapidjson::Document effective;
    effective.CopyFrom(request, effective.GetAllocator());
    auto config = read_configuration(effective, 1, true);
    if ((config.profile != observation_profile::spatial && config.profile != observation_profile::spatial_flux) ||
        std::ranges::any_of(config.populations, [](const auto& cell) { return cell.parameters.growth != 0.; }))
        throw std::invalid_argument("Expected a pure diffusion Spatial profile");
    const bool capture = options["datedFluxWitness"].GetBool();
    rapidjson::StringBuffer graph, pirt;
    json_writer graph_writer(graph), pirt_writer(pirt);
    write_irt(graph_writer, config);
    write_pirt(pirt_writer, config);
    irt::journal_scope journal;
    irt::modeling modeling;
    irt::project project;
    load_registry(modeling, find_assets(true));
    load_graph(modeling, project, {graph.GetString(), graph.GetSize()}, {pirt.GetString(), pirt.GetSize()});
    auto& group = *project.variable_observers.begin();
    grid_sink sink(config.end_day * config.samples_per_day, config.samples_per_day);
    for_outputs(config, [&](const auto& instance, const auto output) { sink.add(project, group, instance, output, true); });
    apply_parameters(project, config);
    const auto physical_count = project.sim.models.ssize();
    std::vector<irt::model_id> integrators;
    for (const auto& cell : config.populations)
        integrators.push_back(resolve_model(project, cell.id, "B").second);
    dated_qss_observation reader(project.sim, config.end_day);
    reader.attach(integrators);
    group.clear();
    require_native(project.simulation_init(modeling), "INITIALIZATION_ERROR", "Initialize witness project");
    int couplings = 0;
    verify_project(project, config, couplings);
    reader.bind();
    flux_witness witness(project.sim, config, project, capture);
    const auto physical = collect_native_spatial(project, config, reader, sink, default_step_budget,
        [&](const auto& sim) { witness.step(sim); });
    if (project.sim.models.ssize() != physical_count + std::ssize(integrators) + 3)
        throw std::runtime_error("Unexpected witness models");
    rapidjson::StringBuffer output;
    json_writer writer(output);
    writer.StartObject();
    writer.Key("physicalSteps"); writer.Uint64(physical.steps);
    writer.Key("physicalTransitions"); writer.Uint64(physical.transitions);
    witness.write(writer);
    if (capture)
        write_grid(writer, sink);
    writer.EndObject();
    return output_json(output);
}
