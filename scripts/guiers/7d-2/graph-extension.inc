    model_id add_growth(const cell& target, const cell_input& input)
    {
#include "reaction-wiring.inc"
    }

    void start_reaction()
    {
        m_reaction.resize(m_cells.size());
        for (unsigned i = 0; i < m_cells.size(); ++i) {
            const auto& cell = m_cells[i];
            const auto& input = m_config.cells[i];
            auto& trace = m_reaction[i];
            trace.stock = cell.stock;
            trace.model = &m_sim.models.get(cell.stock);
            trace.area = input.area;
            trace.quantum_density = m_config.quantum;
            const auto& stock = irt::get_dyn<irt::qss3_integrator>(*trace.model);
            if (stock.dQ != m_config.quantum * input.area)
                throw run_error("INITIALIZATION_ERROR", "Biomass quantum was not hydrated from cell area");
            m_quanta.push_back(stock.dQ);
            if (irt::is_defined(cell.growth)) {
                const auto& growth = irt::get_dyn<irt::qss3_wsum_2>(m_sim.models.get(cell.growth));
                m_reaction_ports.emplace(growth.y[0], &trace.reaction);
            }
            if (!m_config.audit) continue;
            trace.read_stock();
            m_first_positive_publication.emplace(stock.y[0], -1.);
            m_calendar.publish(stock);
            m_reaction_stocks.emplace(cell.stock, &trace);
            m_reaction_densities.emplace(cell.density, &trace);
            if (m_config.detail) {
                const auto capacity = input.area * input.kappa;
                trace.continuous_reaction.emplace(input.growth, capacity).replace(trace.continuous);
                trace.quantized_reaction.emplace(input.growth, capacity).replace({0., {0., 0., 0., 0.}});
                m_biomass_routes.emplace(stock.y[0], &*trace.quantized_reaction);
                m_trace_values += 10;
            }
        }
        for (unsigned i = 0; m_config.audit && i < m_shares.size(); ++i) {
            const auto id = m_shares[i].cumulative;
            const auto& stock = irt::get_dyn<irt::qss3_integrator>(m_sim.models.get(id));
            m_calendar.publish(stock);
            m_catch_segments.emplace(id, native_segment(id));
        }
    }

    void append_trace_jet()
    {
        m_trace_values += 5;
        if (supplemental_values() > 1'000'000)
            throw run_error("OUTPUT_LIMIT", "Detailed reaction trace exceeds the value budget");
    }

    void verify_cumulative(const polynomial& piece, double date, model_id id)
    {
        if (date <= piece.origin) return;
        const auto [a, b, c, d] = piece.coefficients;
        const polynomial derivative{piece.origin, {b, 2. * c, 3. * d, 0.}};
        const auto minimum = derivative.minimum(date);
        const auto stock_minimum = piece.minimum(date);
        if (!std::isfinite(minimum) || !std::isfinite(stock_minimum) ||
            minimum < -1e-12 || stock_minimum < -1e-12) {
            std::ostringstream error;
            error.precision(17);
            error << "Inadmissible catch integral model " << irt::ordinal(id) << " on ["
                  << piece.origin << ", " << date << "], minimum slope " << minimum
                  << ", minimum stock " << stock_minimum << ", jet " << a << ' ' << b << ' ' << c << ' ' << d;
            throw run_error("NUMERICAL_DOMAIN", error.str());
        }
        m_min_catch_slope = std::min(m_min_catch_slope, minimum);
    }

    void trace_word(std::uint64_t word)
    {
        m_hash = (m_hash ^ word) * 0x100000001b3ULL;
    }

    void observe_reaction(double date)
    {
        if (date != m_publication_day) {
            m_publication_day = date;
            m_publications_today = 0;
        }
        const bool fingerprint = m_cells.size() <= 4;
        if (fingerprint) {
            trace_word(std::bit_cast<std::uint64_t>(date));
            for (auto type : m_sim.transitions.types()) {
                trace_word(irt::ordinal(type));
                const auto ids = m_sim.transitions.models(type);
                trace_word(ids.size());
                for (auto id : ids) trace_word(irt::ordinal(id));
            }
            trace_word(m_sim.active_output_ports.size());
        }
        if (m_config.audit) {
            for (auto id : m_sim.transitions.models(irt::dynamics_type::qss3_integrator)) {
                if (const auto found = m_reaction_stocks.find(id); found != m_reaction_stocks.end()) {
                    auto& trace = *found->second;
                    if (date == trace.deadline) {
                        ++m_calendar.internal;
                        m_calendar.consume(trace.scheduled_duration);
                    } else {
                        ++m_calendar.external;
                        m_calendar.consume(date - trace.continuous.origin);
                    }
                    m_calendar.publish(irt::get_dyn<irt::qss3_integrator>(*trace.model));
                    if (m_config.detail) append_trace_jet();
                    trace.advance_stock(date);
                } else if (const auto capture = m_catch_segments.find(id); capture != m_catch_segments.end()) {
                    verify_cumulative(capture->second, date, id);
                    m_calendar.publish(irt::get_dyn<irt::qss3_integrator>(m_sim.models.get(id)));
                    capture->second = native_segment(id);
                }
            }
            for (auto id : m_sim.transitions.models(irt::dynamics_type::qss3_gain))
                if (const auto found = m_reaction_densities.find(id); found != m_reaction_densities.end()) {
                    auto& trace = *found->second;
                    const auto& gain = irt::get_dyn<irt::qss3_gain>(m_sim.models.get(id));
                    trace.check(date);
                    trace.density.replace(date, {gain.k * gain.value[0], gain.k * gain.value[1], gain.k * gain.value[2]});
                }
        }
        for (std::size_t i = 0; i < m_sim.active_output_ports.size(); ++i) {
            const auto port = m_sim.active_output_ports[i];
            const auto& message = m_sim.active_output_messages[i];
            if (fingerprint) {
                trace_word(irt::ordinal(port));
                for (unsigned k = 0; k < 3; ++k) trace_word(std::bit_cast<std::uint64_t>(message[k]));
            }
            if (const auto found = m_reaction_ports.find(port); found != m_reaction_ports.end())
                found->second->replace(date, message);
            if (const auto found = m_first_positive_publication.find(port);
                found != m_first_positive_publication.end()) {
                ++m_publications_today;
                if (date > 0. && found->second < 0.) found->second = date;
            }
            if (const auto found = m_biomass_routes.find(port); found != m_biomass_routes.end()) {
                append_trace_jet();
                found->second->replace({date, {message[0], message[1], message[2], 0.}});
            }
        }
    }

    void finish_reaction()
    {
        if (!m_config.audit) return;
        for (auto& trace : m_reaction) trace.check(m_end);
        for (const auto& [id, piece] : m_catch_segments) verify_cumulative(piece, m_end, id);
        if (m_dates.size() * frame_width() + supplemental_values() > 1'000'000)
            throw run_error("OUTPUT_LIMIT", "Experimental response exceeds the value budget");
    }

    void observe_before_recovery(double date)
    {
        m_last_recovery = date;
        double free = 0., production = 0., caught = 0., initial = 0.;
        for (unsigned i = 0; i < m_cells.size(); ++i) {
            free += read_stock(m_cells[i].stock, date);
            initial += m_config.cells[i].initial;
            production += m_reaction[i].reaction.cumulative.integrated(date);
        }
        for (const auto& share : m_shares) caught += read_stock(share.cumulative, date);
        const auto [retained, recovered] = m_recovery->before(caught);
        append(m_before_recovery, date, free, production, retained, recovered, caught,
               free + retained + recovered - production - initial);
    }

    std::size_t supplemental_values() const
    {
        return m_trace_values + m_quanta.size() + m_before_recovery.size() +
               m_activity_publications.size() + 12 * m_cells.size();
    }

    std::size_t frame_width() const
    {
        return 5 + (7 + m_config.audit + 2 * m_config.detail) * m_cells.size() +
               2 * m_edges.size() + 3 * m_shares.size() +
               (m_config.recovery ? m_config.recovery->frame_width() : 0);
    }

    template<class Writer>
    void write_reaction_diagnostics(Writer& writer) const
    {
        writer.Key("quantumBiomassKg"); writer.StartArray();
        for (const auto q : m_quanta) writer.Double(q);
        writer.EndArray();
        if (m_cells.size() <= 4) {
            const auto hash = std::to_string(m_hash);
            writer.Key("calendarAndMessagesHash"); writer.String(hash.c_str());
        }
        if (!m_config.audit) return;
        writer.Key("segmentDiagnostics"); writer.StartObject();
        writer.Key("calendarAbsorbed"); writer.Uint64(m_calendar.absorbed);
        writer.Key("minimumCatchSlope"); writer.Double(m_min_catch_slope);
        writer.Key("cells"); writer.StartArray();
        for (const auto& trace : m_reaction) {
            writer.StartObject();
            writer.Key("minimumStockKg"); writer.Double(trace.stock_bounds.low);
            writer.Key("minimumDensityKgKm2"); writer.Double(trace.density_bounds.low);
            writer.Key("maximumBandGapKgKm2"); writer.Double(trace.max_gap);
            const auto& stock = irt::get_dyn<irt::qss3_integrator>(*trace.model);
            writer.Key("firstPositivePublicationDay"); writer.Double(m_first_positive_publication.at(stock.y[0]));
            if (trace.first_violation) {
                const auto& violation = *trace.first_violation;
                writer.Key("firstBandViolation"); writer.StartArray();
                writer.Double(violation.from); writer.Double(violation.to); writer.Double(violation.error);
                if (std::isfinite(violation.deadline)) writer.Double(violation.deadline);
                else writer.Null();
                for (auto coefficient : violation.jet) writer.Double(coefficient);
                for (auto coefficient : violation.density) writer.Double(coefficient);
                writer.EndArray();
            }
            writer.EndObject();
        }
        writer.EndArray(); writer.EndObject();
        if (!m_config.detail) return;
        writer.Key("biomassJets"); writer.StartArray();
        for (const auto& trace : m_reaction) {
            writer.StartObject();
            const auto series = [&](const char* key, const auto& integral) {
                writer.Key(key); writer.StartArray();
                for (const auto& jet : integral.jets) {
                    writer.StartArray(); writer.Double(jet.origin);
                    for (auto coefficient : jet.coefficients) writer.Double(coefficient);
                    writer.EndArray();
                }
                writer.EndArray();
            };
            series("q", *trace.quantized_reaction);
            series("X", *trace.continuous_reaction);
            writer.EndObject();
        }
        writer.EndArray();
    }

    std::vector<rdh_trace::cell_trace> m_reaction;
    std::unordered_map<model_id, rdh_trace::cell_trace*> m_reaction_stocks, m_reaction_densities;
    std::unordered_map<model_id, polynomial> m_catch_segments;
    std::unordered_map<irt::output_port_id, rdh_trace::emission*> m_reaction_ports;
    std::unordered_map<irt::output_port_id, rdh_trace::reaction_integral*> m_biomass_routes;
    std::unordered_map<irt::output_port_id, double> m_first_positive_publication;
    rdh_trace::calendar_trace m_calendar;
    double m_min_catch_slope = 0., m_last_recovery = -1.;
    double m_activity_day = -1., m_publication_day = -1.;
    unsigned m_publications_today = 0;
    std::size_t m_trace_values = 0;
    std::uint64_t m_hash = 0xcbf29ce484222325ULL;
    std::vector<double> m_flux_integrals, m_production, m_total_production, m_before_recovery, m_quanta;
    std::vector<double> m_consumed, m_reaction_comparison, m_activity_publications;
