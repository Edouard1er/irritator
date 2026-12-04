    // Roles: stock i/j, density i/j, gradient, forward gain, reverse gain.
    void start_flux_trace()
    {
        if (!m_config.flux_edge) return;
        if (*m_config.flux_edge >= m_edges.size())
            throw std::invalid_argument("Flux trace edge index is out of range");
        const auto& input = m_config.edges[*m_config.flux_edge];
        const auto& edge = m_edges[*m_config.flux_edge];
        const auto& i = m_cells[input.from];
        const auto& j = m_cells[input.to];
        const auto port = [&]<class Dynamics>(model_id id) {
            return irt::get_dyn<Dynamics>(m_sim.models.get(id)).y[0];
        };
        const std::array ids{i.stock, j.stock, i.density, j.density, edge.gradient, edge.flux, edge.reverse};
        const std::array ports{
            port.template operator()<irt::qss3_integrator>(i.stock),
            port.template operator()<irt::qss3_integrator>(j.stock),
            port.template operator()<irt::qss3_gain>(i.density),
            port.template operator()<irt::qss3_gain>(j.density),
            port.template operator()<irt::qss3_wsum_2>(edge.gradient),
            port.template operator()<irt::qss3_gain>(edge.flux),
            port.template operator()<irt::qss3_gain>(edge.reverse)};
        for (unsigned role = 0; role < ids.size(); ++role) {
            m_flux_models.emplace(ids[role], role);
            m_traced_ports.emplace(ports[role], role);
            m_flux_model_ids.push_back(irt::ordinal(ids[role]));
        }
        // Seed the routed flux before the first publication.
        append(m_flux_emissions, 0., 0., 5., 0., 0., 0.);
        append(m_flux_emissions, 0., 0., 6., 0., 0., 0.);
    }

    double quantized_stock(model_id id, double date) const
    {
        const auto& stock = irt::get_dyn<irt::qss3_integrator>(m_sim.models.get(id));
        const auto h = date - stock.physical_origin;
        return stock.q + h * (stock.mq + h * stock.pq);
    }

    void assert_flux_budget(std::size_t frames) const
    {
        if (frames * frame_width() + supplemental_values() + flux_trace_values() > 1'000'000)
            throw run_error("OUTPUT_LIMIT", "Passive flux trace exceeds the value budget");
    }

    void observe_flux_trace(double date)
    {
        if (!m_config.flux_edge) return;
        const auto began = graph_native::clock_type::now();
        if (date != m_flux_day) {
            m_flux_day = date;
            m_flux_microstep = 0;
            m_flux_touched = false;
        }
        ++m_flux_microstep;
        for (const auto type : {irt::dynamics_type::qss3_integrator, irt::dynamics_type::qss3_gain,
                                irt::dynamics_type::qss3_wsum_2}) {
            for (const auto id : m_sim.transitions.models(type)) {
                const auto tracked = m_flux_models.find(id);
                if (tracked == m_flux_models.end()) continue;
                const auto& model = m_sim.models.get(id);
                double origin = model.tl, deadline = -1., sigma = -1.;
                if (type == irt::dynamics_type::qss3_integrator) {
                    const auto& stock = irt::get_dyn<irt::qss3_integrator>(model);
                    origin = stock.physical_origin;
                    if (std::isfinite(stock.physical_deadline)) deadline = stock.physical_deadline;
                    if (std::isfinite(stock.sigma)) sigma = stock.sigma;
                }
                append(m_flux_transitions, date, double(m_flux_microstep), double(tracked->second),
                       origin, deadline, sigma);
                m_flux_touched = true;
            }
        }
        for (std::size_t i = 0; i < m_sim.active_output_ports.size(); ++i) {
            const auto tracked = m_traced_ports.find(m_sim.active_output_ports[i]);
            if (tracked == m_traced_ports.end()) continue;
            const auto& jet = m_sim.active_output_messages[i];
            append(m_flux_emissions, date, double(m_flux_microstep), double(tracked->second),
                   jet[0], jet[1], jet[2]);
            m_flux_touched = true;
        }
        if (m_flux_touched && m_sim.next_time() > date) {
            const auto& input = m_config.edges[*m_config.flux_edge];
            const auto& edge = m_edges[*m_config.flux_edge];
            const auto i = m_cells[input.from].stock;
            const auto j = m_cells[input.to].stock;
            append(m_flux_closed, date,
                   quantized_stock(i, date), quantized_stock(j, date),
                   read_stock(i, date), read_stock(j, date),
                   read_gain(edge.flux, date), read_gain(edge.reverse, date), edge.integrated(date));
        }
        assert_flux_budget(m_dates.size());
        m_flux_collection += graph_native::clock_type::now() - began;
    }

    void sample_flux_trace(double date)
    {
        if (!m_config.flux_edge) return;
        const auto began = graph_native::clock_type::now();
        for (const auto& cell : m_cells)
            append(m_flux_q, quantized_stock(cell.stock, date));
        for (const auto& edge : m_edges) {
            const auto h = date - edge.origin;
            append(m_flux_routed, edge.jet[0] + h * (edge.jet[1] + h * edge.jet[2]));
        }
        assert_flux_budget(m_dates.size() + 1);
        m_flux_collection += graph_native::clock_type::now() - began;
    }

    std::size_t flux_trace_values() const
    {
        if (!m_config.flux_edge) return 0;
        return 2 + m_flux_model_ids.size() + m_flux_transitions.size() + m_flux_emissions.size() +
               m_flux_closed.size() + m_flux_q.size() + m_flux_routed.size();
    }

    template<class Writer>
    void write_flux_trace(Writer& writer) const
    {
        if (!m_config.flux_edge) return;
        writer.Key("fluxTrace"); writer.StartObject();
        writer.Key("edgeIndex"); writer.Uint(*m_config.flux_edge);
        writer.Key("collectionMs");
        writer.Double(std::chrono::duration<double, std::milli>(m_flux_collection).count());
        writer.Key("modelIds"); writer.StartArray();
        for (const auto id : m_flux_model_ids) writer.Uint64(id);
        writer.EndArray();
        const auto values = [&](const char* key, const std::vector<double>& data) {
            writer.Key(key); writer.StartArray();
            for (const auto value : data) writer.Double(value);
            writer.EndArray();
        };
        values("transitions", m_flux_transitions);
        values("emissions", m_flux_emissions);
        values("closed", m_flux_closed);
        values("quantizedBiomassKg", m_flux_q);
        values("routedFluxKgPerDay", m_flux_routed);
        writer.EndObject();
    }

    std::unordered_map<model_id, unsigned> m_flux_models;
    std::unordered_map<irt::output_port_id, unsigned> m_traced_ports;
    std::vector<std::uint64_t> m_flux_model_ids;
    std::vector<double> m_flux_transitions, m_flux_emissions, m_flux_closed, m_flux_q, m_flux_routed;
    graph_native::clock_type::duration m_flux_collection{};
    double m_flux_day = -1.;
    unsigned m_flux_microstep = 0;
    bool m_flux_touched = false;
