// Distributed under the Boost Software License, Version 1.0.
#pragma once

#include "graph-observations.hpp"

#include <span>

namespace graph_native {

inline void advance_native_simulation(irt::simulation& sim, const char* code, const char* stage)
{
    const auto status = sim.run();
    if (!status && status.error() == irt::error_code(irt::simulation_errc::memory_error))
        require_native(status, "MEMORY_LIMIT", stage);
    require_native(status, code, stage);
}

// The coordinator drains the physical bags before calling read(). This class
// adds only native observation couplings and drains the protocol at that date.
class dated_qss_observation
{
public:
    dated_qss_observation(irt::simulation& sim, double end)
      : m_sim(sim), m_end(end)
    {}

    void attach(std::span<const irt::model_id> integrators)
    {
        if (!m_sim.grow_models_to(m_sim.models.size() + integrators.size() + 3) ||
            !m_sim.grow_connections_to(m_sim.nodes.capacity() + 5 * integrators.size() + 16))
            throw run_error("MEMORY_LIMIT", "Reserve native observation couplings");

        m_clock = m_sim.get_id(m_sim.alloc<irt::constant>());
        m_sim.parameters[m_clock].set_constant(0., m_end + 1.);
        m_tag = m_sim.get_id(m_sim.alloc<irt::event_tag>());
        auto& tag = m_sim.parameters[m_tag];
        tag.reals[0] = tag.reals[1] = 1.;
        const auto consumer = m_sim.get_id(m_sim.alloc<irt::counter>());
        connect(m_clock, 0, m_tag, 0);
        connect(m_clock, 0, m_tag, 1);
        for (const auto integrator : integrators) {
            const auto observer = m_sim.get_id(m_sim.alloc<irt::state_observer>());
            connect(integrator, 0, observer, 0);
            connect(m_tag, 0, observer, 1);
            connect(observer, 0, consumer, 0);
            connect(observer, 1, consumer, 0);
            m_channels.push_back({ integrator, observer });
        }
    }

    void bind()
    {
        m_clock_output = irt::get_dyn<irt::constant>(m_sim.models.get(m_clock)).y[0];
        m_tag_output = irt::get_dyn<irt::event_tag>(m_sim.models.get(m_tag)).y[0];
        for (std::size_t i = 0; i < m_channels.size(); ++i) {
            const auto& channel = m_channels[i];
            const auto& observer = irt::get_dyn<irt::state_observer>(m_sim.models.get(channel.observer));
            const auto& integrator = irt::get_dyn<irt::qss3_integrator>(m_sim.models.get(channel.integrator));
            add_port(integrator.y[1], i, phase::reply);
            add_port(observer.y[2], i, phase::request);
            add_port(observer.y[0], i, phase::result);
            add_port(observer.y[1], i, phase::failure);
        }
    }

    void read(double date, std::uint64_t remaining_steps)
    {
        if (!std::isfinite(date) || date < m_sim.current_time() || date > m_end ||
            date < m_sim.limits.begin() || m_sim.limits.expired(date) || !(m_sim.next_time() > date))
            throw run_error("OBSERVATION_ERROR", "Native read requires a closed physical date");

        ++m_ticket;
        for (auto& channel : m_channels)
            channel.next = phase::request;

        m_sim.current_time(date);
        require_native(m_sim.send_value(m_clock, m_ticket), "OBSERVATION_ERROR", "Schedule native read");
        std::uint64_t microsteps = 0;
        bool clock_emitted = false;
        bool tag_emitted = false;
        while (m_sim.next_time() == date) {
            if (microsteps == remaining_steps || microsteps == 2'000)
                throw run_error("COMPUTATION_LIMIT", "Native observation exceeded its step budget");
            ++microsteps;
            advance_native_simulation(m_sim, "OBSERVATION_ERROR", "Drain native read");
            for (const auto type : m_sim.transitions.types()) {
                if (type != irt::dynamics_type::constant && type != irt::dynamics_type::event_tag &&
                    type != irt::dynamics_type::state_observer && type != irt::dynamics_type::qss3_integrator &&
                    type != irt::dynamics_type::counter)
                    throw run_error("OBSERVATION_ERROR", "Unexpected native transition during read");
                control_transitions += m_sim.transitions.models(type).size();
            }
            for (std::size_t i = 0; i < m_sim.active_output_ports.size(); ++i) {
                const auto port = m_sim.active_output_ports[i];
                const auto& message = m_sim.active_output_messages[i];
                if (port == m_clock_output) {
                    if (clock_emitted || message[0] != m_ticket)
                        throw run_error("OBSERVATION_ERROR", "Invalid native read trigger");
                    clock_emitted = true;
                } else if (port == m_tag_output) {
                    if (!clock_emitted || tag_emitted || message[1] != m_ticket || message[2] != 1.)
                        throw run_error("OBSERVATION_ERROR", "Invalid native read identity");
                    tag_emitted = true;
                } else {
                    receive(port, message);
                }
            }
        }
        control_steps += microsteps;
        if (!(m_sim.next_time() > date) || !clock_emitted || !tag_emitted ||
            !std::ranges::all_of(m_channels, [](const auto& c) { return c.next == phase::done; }))
            throw run_error("OBSERVATION_ERROR", "Incomplete native observation replies");
        replies += m_channels.size();
    }

    double value(std::size_t index) const noexcept { return m_channels[index].value; }

    std::uint64_t control_steps = 0;
    std::uint64_t control_transitions = 0;
    std::uint64_t replies = 0;

private:
    enum class phase { request, reply, result, done, failure };
    struct channel {
        irt::model_id integrator;
        irt::model_id observer;
        phase next = phase::request;
        double value = 0.;
    };

    void connect(irt::model_id source, int out, irt::model_id target, int in)
    {
        require_native(m_sim.connect(m_sim.models.get(source), out, m_sim.models.get(target), in),
                       "INITIALIZATION_ERROR", "Wire native state observation");
    }

    void add_port(irt::output_port_id id, std::size_t index, phase stage)
    {
        if (!irt::is_defined(id) || !m_ports.emplace(id, std::pair{index, stage}).second)
            throw run_error("INITIALIZATION_ERROR", "Invalid native observation port");
    }

    void receive(irt::output_port_id port, const irt::message& message)
    {
        const auto found = m_ports.find(port);
        if (found == m_ports.end())
            throw run_error("OBSERVATION_ERROR", "Unexpected output during native read");
        const auto [index, stage] = found->second;
        auto& channel = m_channels[index];
        const auto owner = static_cast<double>(channel.observer);
        if (channel.next != stage)
            throw run_error("OBSERVATION_ERROR", "Repeated, refused or out-of-order native reply");
        switch (stage) {
        case phase::request:
            if (message != irt::message{m_ticket, owner, 0.})
                throw run_error("OBSERVATION_ERROR", "Invalid native probe ticket or owner");
            channel.next = phase::reply;
            break;
        case phase::reply:
            if (message[1] != m_ticket || message[2] != owner || !std::isfinite(message[0]))
                throw run_error("OBSERVATION_ERROR", "Invalid native reply value, ticket or owner");
            channel.value = message[0];
            channel.next = phase::result;
            break;
        case phase::result:
            if (message != irt::message{channel.value, m_ticket, 1.})
                throw run_error("OBSERVATION_ERROR", "Native observer result does not match the reply");
            channel.next = phase::done;
            break;
        default:
            throw run_error("OBSERVATION_ERROR", "Invalid native observer output");
        }
    }

    irt::simulation& m_sim;
    double m_end;
    double m_ticket = 0.;
    irt::model_id m_clock{}, m_tag{};
    irt::output_port_id m_clock_output{}, m_tag_output{};
    std::vector<channel> m_channels;
    std::unordered_map<irt::output_port_id, std::pair<std::size_t, phase>> m_ports;
};

} // namespace graph_native
