#pragma once

#include <limits>

namespace guiers_coupled {
class trace {
    using writer = rapidjson::Writer<rapidjson::StringBuffer>;
    graph& m_graph;
    irt::simulation& m_sim;
    std::map<model_id, std::string> m_labels;
    std::map<irt::output_port_id, std::pair<model_id, unsigned>> m_ports;
    bool m_rejected = false;

    static void number(writer& out, double value)
    {
        if (std::isfinite(value)) out.Double(value);
        else out.Null();
    }

    static void array(writer& out, auto... values)
    {
        out.StartArray();
        (number(out, values), ...);
        out.EndArray();
    }

    static void id(writer& out, model_id model)
    {
        out.Uint(irt::get_index(model));
    }

    static void line(const auto& emit)
    {
        rapidjson::StringBuffer buffer;
        writer out(buffer);
        out.StartObject();
        emit(out);
        out.EndObject();
        std::cout << buffer.GetString() << '\n';
    }

    void state(writer& out, model_id id_, const std::string& label) const
    {
        const auto& model = m_sim.models.get(id_);
        const auto segment = m_graph.native_segment(id_);
        out.StartObject();
        out.Key("name"); out.String(label.c_str());
        out.Key("origin"); number(out, segment.origin);
        out.Key("tl"); number(out, model.tl);
        out.Key("tn"); number(out, model.tn);
        out.Key("jet");
        const auto [a, b, c, d] = segment.coefficients;
        array(out, a, b, c, d);
        if (model.type == irt::dynamics_type::qss3_integrator) {
            const auto& qss = irt::get_dyn<irt::qss3_integrator>(model);
            out.Key("derivative"); array(out, qss.u, qss.mu, qss.pu);
            out.Key("quantized"); array(out, qss.q, qss.mq, qss.pq);
            out.Key("quantum"); number(out, qss.dQ);
            out.Key("sigma"); number(out, qss.sigma);
            out.Key("deadline"); number(out, qss.physical_deadline);
        }
        out.EndObject();
    }

    void diagnose(writer& out, const auto& check)
    {
        if (m_rejected) return;
        try {
            check();
        } catch (const run_error& error) {
            m_rejected = true;
            out.Key("referenceError"); out.StartObject();
            out.Key("code"); out.String(error.code);
            out.Key("message"); out.String(error.what());
            out.EndObject();
        }
    }

public:
    trace(graph& g, const std::vector<model_id>& nets) : m_graph(g), m_sim(g.m_sim)
    {
        for (unsigned i = 0; i < g.m_cells.size(); ++i) {
            m_labels.emplace(g.m_cells[i].stock, "B" + std::to_string(i));
            m_labels.emplace(g.m_cells[i].density, "rho" + std::to_string(i));
        }
        for (unsigned i = 0; i < g.m_shares.size(); ++i) {
            m_labels.emplace(g.m_shares[i].effort, "E" + std::to_string(i));
            m_labels.emplace(g.m_shares[i].rate, "H" + std::to_string(i));
            m_labels.emplace(g.m_shares[i].cumulative, "C" + std::to_string(i));
        }
        for (unsigned i = 0; i < g.m_edges.size(); ++i)
            m_labels.emplace(g.m_edges[i].flux, "F" + std::to_string(i));
        line([&](writer& out) {
            out.Key("profile"); out.String("qss3-domain-trace");
            out.Key("coreSha256"); out.String(IRRITATOR_RUNNER_QSS_CORE_SHA256);
            out.Key("densityQuantum"); number(out, g.m_config.quantum);
            out.Key("models"); out.Uint(g.model_count);
            out.Key("connections"); out.Uint(g.connection_count);
            out.Key("nets"); out.StartArray();
            for (const auto net : nets) id(out, net);
            out.EndArray();
            out.Key("topology"); out.StartArray();
            for (auto& model : m_sim.models) {
                const auto model_id_ = m_sim.models.get_id(model);
                out.StartObject();
                out.Key("id"); id(out, model_id_);
                out.Key("type"); out.Uint(irt::ordinal(model.type));
                if (const auto label = m_labels.find(model_id_); label != m_labels.end()) {
                    out.Key("name"); out.String(label->second.c_str());
                }
                out.EndObject();
            }
            out.EndArray();
            out.Key("states"); out.StartArray();
            for (const auto& [model, label] : m_labels) state(out, model, label);
            out.EndArray();
        });
    }

    int run()
    {
        double previous = -1;
        unsigned step = 0, same_date_steps = 0;
        while (m_sim.next_time() <= m_graph.m_end) {
            const auto date = m_sim.next_time();
            same_date_steps = date == previous ? same_date_steps + 1 : 1;
            if (step == 500'000 || same_date_steps > 2'000) {
                line([&](writer& out) {
                    out.Key("status"); out.String("COMPUTATION_LIMIT");
                    out.Key("date"); number(out, date);
                });
                return 2;
            }
            previous = date;
            // Record source port identities before the transition. A watched source is
            // unnecessary here: every flow of interest has a native consumer.
            for (auto& model : m_sim.models)
                (void)irt::dispatch(model, [&](auto& dynamics) {
                    if constexpr (irt::has_output_port<decltype(dynamics)>)
                        for (unsigned p = 0; p < std::size(dynamics.y); ++p)
                            if (irt::is_defined(dynamics.y[p]))
                                m_ports.try_emplace(dynamics.y[p], m_sim.models.get_id(model), p);
                    return irt::success();
                });
            require_native(m_sim.run(), "EXECUTION_ERROR", "Advance trace");
            line([&](writer& out) {
                out.Key("step"); out.Uint(++step);
                out.Key("date"); number(out, m_sim.current_time());
                out.Key("next"); number(out, m_sim.next_time());
                out.Key("states"); out.StartArray();
                unsigned transitions = 0;
                for (const auto type : m_sim.transitions.types())
                    for (const auto model : m_sim.transitions.models(type)) {
                        ++transitions;
                        if (const auto label = m_labels.find(model); label != m_labels.end())
                            state(out, model, label->second);
                    }
                out.EndArray();
                out.Key("transitions"); out.Uint(transitions);
                out.Key("messages"); out.StartArray();
                for (unsigned i = 0; i < m_sim.active_output_ports.size(); ++i) {
                    const auto port = m_sim.active_output_ports[i];
                    const auto& message = m_sim.active_output_messages[i];
                    out.StartObject();
                    if (const auto source = m_ports.find(port); source != m_ports.end()) {
                        out.Key("source"); id(out, source->second.first);
                        out.Key("port"); out.Uint(source->second.second);
                    }
                    out.Key("destinations"); out.StartArray();
                    m_sim.for_each(port, [&](const irt::model& model, auto input) {
                        out.StartArray(); id(out, m_sim.models.get_id(model)); out.Uint(input); out.EndArray();
                    });
                    out.EndArray();
                    out.Key("jet"); array(out, message[0], message[1], message[2]);
                    out.EndObject();
                }
                out.EndArray();
                diagnose(out, [&] { m_graph.step(); });
            });
        }
        line([&](writer& out) {
            out.Key("status"); out.String("finished");
            out.Key("date"); number(out, m_graph.m_end);
            diagnose(out, [&] { m_graph.finish(); });
        });
        return 0;
    }
};
}
