#pragma once

#include <iomanip>
#include <ostream>

#include <bit>
#include "guiers-recovery.hpp"
#include "guiers-budget.hpp"

// Additive pure-diffusion composition using the same QSS3 density gain,
// oriented gradient and opposite fluxes as the historical Cell/Edge registry.
namespace guiers_coupled {
using irt::model_id;
using graph_native::run_error;
using graph_native::require_native;

// The caller has closed the current date. Publication still takes place
// through the ordinary DEVS routing path.
inline void schedule_at(irt::simulation& sim, irt::model& source, double day)
{
    if (source.handle == irt::invalid_heap_handle)
        sim.sched.alloc(source, sim.models.get_id(source), day);
    else if (sim.sched.is_in_tree(source.handle))
        sim.sched.update(source, day);
    else
        sim.sched.reintegrate(source, day);
    source.tn = day;
}

struct cell_input { double area, initial, growth = 0., kappa = 100.; };
struct edge_input { unsigned from, to; double conductance; };
using pressure_schedule = std::vector<std::pair<double, double>>;
struct share_input { unsigned net, cell; double length, beta; pressure_schedule pressure{}; };

struct configuration {
    double quantum, step;
    std::vector<cell_input> cells;
    std::vector<edge_input> edges;
    std::vector<share_input> shares;
    std::vector<double> observation_days;
    std::optional<recovery_configuration> recovery;
    bool reaction_observation = false;
    std::size_t observation_budget = 1'000'000;
    bool pressure_version = false;
    std::vector<pressure_schedule> pressure;
    std::vector<std::vector<std::pair<double, double>>> strict_intervals;
    bool interactive = false;
    std::optional<unsigned> observation_probe_cell;
    bool band_diagnostics = false;

    bool isolated_populations() const
    {
        return !interactive && edges.empty() && shares.empty();
    }

    std::size_t growing_populations() const
    {
        return static_cast<std::size_t>(std::ranges::count_if(cells, [](const auto& cell) { return cell.growth != 0.; }));
    }

    unsigned model_budget() const
    {
        const auto growing = growing_populations();
        if (isolated_populations()) {
            // A stock and its density gain, plus the nine logistic operators
            // and its derivative sum for each growing population.
            return static_cast<unsigned>(2 * cells.size() + 10 * growing);
        }
        unsigned pressure_models = 0;
        for (const auto& schedule : pressure)
            if (schedule.size() > 1) pressure_models += static_cast<unsigned>(schedule.size()) + 1;
        for (const auto& share : shares) {
            if (share.pressure.size() > 1) pressure_models += static_cast<unsigned>(share.pressure.size()) + 2;
            else if (!pressure.empty() && pressure[share.cell].size() > 1) ++pressure_models;
        }
        if (interactive) pressure_models += static_cast<unsigned>(4 * cells.size() + shares.size());
        return static_cast<unsigned>(3 * cells.size() + 5 * edges.size() + 7 * shares.size() + 10 * growing) + pressure_models;
    }

    std::size_t connection_budget(unsigned model_slots) const
    {
        if (isolated_populations()) {
            // One stock-to-density link, eleven internal logistic links, and
            // the two links carrying reaction through the derivative to stock.
            return cells.size() + 13 * growing_populations();
        }
        return 3 * std::size_t(model_slots);
    }
};

struct cell {
    model_id stock, density, effort{}, harvest{};
    std::vector<model_id> incoming, efforts, harvests;
};

struct integrated_jet {
    double origin = 0., integral = 0.;
    std::array<double, 3> jet{};

    void checkpoint(auto& archive) { archive(origin, integral, jet); }

    double evaluate(double date) const
    {
        const auto h = date - origin;
        return jet[0] + h * (jet[1] + h * jet[2]);
    }

    double integrated(double date) const
    {
        const auto h = date - origin;
        return integral + h * (jet[0] + h * (jet[1] / 2. + h * jet[2] / 3.));
    }

    void replace(double date, const auto& message)
    {
        integral = integrated(date);
        origin = date;
        jet = {message[0], message[1], message[2]};
    }
};

struct edge { model_id flux; integrated_jet transfer; };

struct share { model_id effort, rate, cumulative, intensity; };

struct polynomial {
    double origin;
    std::array<double, 4> coefficients;

    void checkpoint(auto& archive) { archive(origin, coefficients); }

    double minimum(double date) const
    {
        const auto [a, b, c, d] = coefficients;
        const auto h = date - origin;
        const auto value = [&](double t) { return ((d * t + c) * t + b) * t + a; };
        const auto final = value(h);
        if (!std::isfinite(final)) return final;
        auto result = std::min(a, final);
        const auto test = [&](double t) {
            if (t > 0. && t < h) result = std::min(result, value(t));
        };
        if (d == 0.) {
            if (c != 0.) test(-b / (2. * c));
        } else {
            const auto discriminant = c * c - 3. * d * b;
            if (discriminant >= 0.) {
                const auto q = -c - std::copysign(std::sqrt(discriminant), c);
                test(q / (3. * d));
                if (q != 0.) test(b / q);
            }
        }
        return result;
    }
};

class graph {
public:
    graph(irt::simulation& sim, const configuration& config, double end,
          const std::vector<model_id>& nets)
        : m_sim(sim), m_config(config), m_end(end), m_grid_count(static_cast<unsigned>(std::ceil(end / config.step)))
    {
        std::vector<bool> local_harvest(config.cells.size(), false);
        for (const auto& share : config.shares)
            local_harvest[share.cell] = true;
        for (const auto& edge : config.edges) {
            if (edge.conductance != 0.) {
                local_harvest[edge.from] = false;
                local_harvest[edge.to] = false;
            }
        }
        for (std::size_t i = 0; i < config.cells.size(); ++i) {
            const auto& input = config.cells[i];
            const auto stock = integrator(input.initial, input.area * config.quantum,
                                          local_harvest[i] ? config.quantum / input.kappa : 0.);
            const auto density = gain(stock, 1. / input.area);
            m_cells.push_back({stock, density});
        }
        for (const auto& input : config.edges) {
            const auto gradient = alloc<irt::qss3_wsum_2>();
            sim.parameters[gradient].set_wsum2(1., -1.);
            connect(m_cells[input.from].density, gradient, 0);
            connect(m_cells[input.to].density, gradient, 1);
            const auto flux = gain(gradient, input.conductance);
            m_cells[input.to].incoming.push_back(flux);
            m_cells[input.from].incoming.push_back(gain(flux, -1.));
            m_edges.push_back({flux});
        }
        std::map<pressure_schedule, model_id> signals;
        if (config.interactive) m_controls.resize(config.cells.size());
        for (const auto& input : config.shares) {
            const auto effort = alloc<irt::qss3_gain>();
            const auto* schedule = !input.pressure.empty() ? &input.pressure :
                config.pressure.empty() ? nullptr : &config.pressure[input.cell];
            if (config.interactive) {
                auto& control = m_controls[input.cell];
                if (!irt::is_defined(control.source)) {
                    const auto base = alloc<irt::qss3_gain>();
                    sim.parameters[base].set_gain(1.);
                    const pressure_schedule nominal{{0., 1.}};
                    for (const auto& [day, coefficient] : schedule && !schedule->empty() ? *schedule : nominal) {
                        const auto source = alloc<irt::constant>();
                        sim.parameters[source].set_constant(coefficient, day);
                        connect(source, base);
                    }
                    control.source = alloc<irt::constant>();
                    control.signal = alloc<irt::qss3_minimum>();
                    sim.parameters[control.source].set_constant(1., 0.);
                    connect(base, control.signal, 0);
                    connect(control.source, control.signal, 1);
                }
                const auto effective = alloc<irt::qss3_multiplier>();
                connect(nets[input.net], effective, 0, 0);
                connect(nets[input.net], effective, 0, 2);
                connect(control.signal, effective, 1);
                connect(effective, effort);
                sim.parameters[effort].set_gain(input.length);
            } else if (schedule && schedule->size() > 1) {
                const auto [entry, inserted] = signals.try_emplace(*schedule);
                if (inserted) {
                    entry->second = alloc<irt::qss3_gain>();
                    sim.parameters[entry->second].set_gain(1.);
                    // Each source has one distinct absolute date. The gain holds
                    // the latest value and shares it across all affected portions.
                    for (const auto& [day, coefficient] : *schedule) {
                        const auto source = alloc<irt::constant>();
                        sim.parameters[source].set_constant(coefficient, day);
                        connect(source, entry->second);
                    }
                }
                const auto effective = alloc<irt::qss3_multiplier>();
                connect(nets[input.net], effective, 0, 0);
                connect(nets[input.net], effective, 0, 2);
                connect(entry->second, effective, 1);
                connect(effective, effort);
                sim.parameters[effort].set_gain(input.length);
            } else {
                const auto coefficient = schedule && !schedule->empty() ? schedule->front().second : 1.;
                sim.parameters[effort].set_gain(input.length * coefficient);
                connect(nets[input.net], effort, 0, 0);
                connect(nets[input.net], effort, 0, 2);
            }
            const auto intensity = gain(effort, input.beta);
            const auto product = alloc<irt::qss3_multiplier>();
            auto& target = m_cells[input.cell];
            connect(intensity, product, 0);
            connect(target.density, product, 1);
            const auto rate = gain(product, 1.);
            const auto cumulative = integrator(0., 0.001);
            connect(rate, cumulative);
            target.efforts.push_back(effort);
            target.harvests.push_back(rate);
            m_shares.push_back({effort, rate, cumulative, intensity});
        }
        if (config.reaction_observation) m_reactions.resize(m_cells.size());
        for (std::size_t i = 0; i < m_cells.size(); ++i) {
            auto& target = m_cells[i];
            auto diffusion = sum(target.incoming);
            if (config.cells[i].growth != 0.) {
                const auto reaction = add_growth(target.stock, config.cells[i], static_cast<unsigned>(i));
                const auto derivative = alloc<irt::qss3_sum_2>();
                connect(reaction, derivative, 0);
                if (irt::is_defined(diffusion)) connect(diffusion, derivative, 1);
                diffusion = derivative;
                const auto& dynamics = irt::get_dyn<irt::qss3_wsum_2>(sim.models.get(reaction));
                m_reaction_ports.emplace(dynamics.y[0], i);
            }
            target.effort = sum(target.efforts);
            target.harvest = sum(target.harvests);
            if (irt::is_defined(target.harvest)) {
                const auto derivative = alloc<irt::qss3_wsum_2>();
                sim.parameters[derivative].set_wsum2(1., -1.);
                if (irt::is_defined(diffusion))
                    connect(diffusion, derivative);
                connect(target.harvest, derivative, 1);
                connect(derivative, target.stock);
            } else if (irt::is_defined(diffusion)) {
                connect(diffusion, target.stock);
            }
        }
        if (config.recovery) {
            std::vector<std::vector<model_id>> sources(nets.size());
            for (unsigned i = 0; i < m_shares.size(); ++i)
                sources[config.shares[i].net].push_back(m_shares[i].cumulative);
            m_recovery.emplace(sim, *config.recovery, nets, sources);
            model_count += m_recovery->models;
            connection_count += m_recovery->connections;
        }
    }

    void start()
    {
        if (m_recovery) m_recovery->start();
        if (m_config.observation_probe_cell) {
            const auto stock = m_cells[*m_config.observation_probe_cell].stock;
            m_probe_port = irt::get_dyn<irt::qss3_integrator>(m_sim.models.get(stock)).y[0];
        }
        for (unsigned i = 0; i < m_cells.size(); ++i) {
            const auto& cell = m_cells[i];
            if (m_config.reaction_observation) {
                const auto& stock = irt::get_dyn<irt::qss3_integrator>(m_sim.models.get(cell.stock));
                if (stock.dQ != m_config.cells[i].area * m_config.quantum)
                    throw run_error("INITIALIZATION_ERROR", "Unexpected wet-area biomass quantum");
            }
            track(cell.stock, "biomass of cell index " + std::to_string(i), &m_minimum_stock);
            track(cell.density, "density of cell index " + std::to_string(i), &m_minimum_density);
            if (m_config.band_diagnostics)
                m_stock_bands.emplace(cell.stock, band_segment{stock_error(cell.stock), i});
        }
        for (unsigned i = 0; i < m_shares.size(); ++i) {
            track(m_shares[i].rate, "catch rate of share index " + std::to_string(i));
            if (m_config.reaction_observation)
                track(m_shares[i].cumulative, "cumulative catch of share index " + std::to_string(i), nullptr, true);
            if (m_config.interactive) {
                const auto& gain = irt::get_dyn<irt::qss3_gain>(m_sim.models.get(m_shares[i].effort));
                m_effort_ports.emplace(gain.y[0], i);
            }
        }
        if (m_config.interactive) m_efforts.resize(m_shares.size());
        for (unsigned i = 0; i < m_edges.size(); ++i) {
            const auto& gain = irt::get_dyn<irt::qss3_gain>(m_sim.models.get(m_edges[i].flux));
            // An unconnected port would never appear in active_output_ports.
            m_flux_ports.emplace(gain.y[0], i);
        }
    }

    double next_sample() const
    {
        const auto extra = m_extra < m_config.observation_days.size()
            ? m_config.observation_days[m_extra] : std::numeric_limits<double>::infinity();
        return std::min(next_grid_sample(), extra);
    }

    void report_progress(std::ostream& out, double date, unsigned same_date_steps) const
    {
        out << "day=" << std::setprecision(std::numeric_limits<double>::max_digits10) << date
            << " steps=" << steps << " transitions=" << transitions << " messages=" << messages
            << " microsteps=" << same_date_steps;
    }

    void step()
    {
        ++steps;
        const auto date = m_sim.current_time();
        if (m_config.interactive) trace(std::bit_cast<std::uint64_t>(date));
        for (const auto type : m_sim.transitions.types()) {
            const auto models = m_sim.transitions.models(type);
            transitions += models.size();
            if (m_config.interactive) {
                trace(irt::ordinal(type)); trace(models.size());
                for (const auto id : models) trace(irt::ordinal(id));
            }
        }
        for (const auto type : {irt::dynamics_type::qss3_integrator, irt::dynamics_type::qss3_gain})
            for (const auto id : m_sim.transitions.models(type))
                if (const auto found = m_checked.find(id); found != m_checked.end()) {
                    validate_segment(found->second, date);
                    found->second.segment = native_segment(id);
                    if (m_config.band_diagnostics) {
                        if (const auto band = m_stock_bands.find(id); band != m_stock_bands.end()) {
                            check_band(band->second, date);
                            band->second.error = stock_error(id);
                        }
                    }
                }
        messages += m_sim.active_output_messages.size();
        for (std::size_t i = 0; i < m_sim.active_output_ports.size(); ++i) {
            const auto port = m_sim.active_output_ports[i];
            const auto& message = m_sim.active_output_messages[i];
            if (m_config.interactive) {
                trace(irt::ordinal(port));
                for (const auto value : message) trace(std::bit_cast<std::uint64_t>(value));
            }
            if (const auto found = m_flux_ports.find(port); found != m_flux_ports.end())
                m_edges[found->second].transfer.replace(date, message);
            if (irt::is_defined(m_probe_port) && port == m_probe_port)
                m_probe_emission.replace(date, message);
            if (m_config.interactive)
                if (const auto found = m_effort_ports.find(port); found != m_effort_ports.end())
                    m_efforts[found->second].replace(date, message);
            if (m_config.reaction_observation)
                if (const auto found = m_reaction_ports.find(port); found != m_reaction_ports.end())
                    m_reactions[found->second].replace(date, message);
        }
        if (m_recovery) m_recovery->step();
    }

    void operation(unsigned net, unsigned port, double day)
    {
        if (m_recovery) m_recovery->operation(net, port, day);
    }

    model_id transfer_source(unsigned net) const { return m_recovery.value().transfer_source(net); }

    void set_pressure(unsigned cell, double date, double coefficient)
    {
        const auto id = m_controls.at(cell).source;
        if (!irt::is_defined(id)) return;
        auto& model = m_sim.models.get(id);
        irt::get_dyn<irt::constant>(model).value = coefficient;
        schedule_at(m_sim, model, date);
    }

    void set_reaction(unsigned cell, bool capacity, double date, double value)
    {
        const auto& models = m_reaction_controls.at(cell);
        auto& model = m_sim.models.get(capacity ? models.capacity : models.growth);
        irt::get_dyn<irt::constant>(model).value = value;
        schedule_at(m_sim, model, date);
        if (capacity) {
            auto& square = m_sim.models.get(models.square);
            set_square_budget(models.square, m_config.cells[cell].area, value);
            auto& stock_parameters = m_sim.parameters[m_cells[cell].stock];
            if (stock_parameters.integers[irt::qss3_integrator::positive_stock_parameter])
                stock_parameters.reals[irt::qss3_integrator::relative_stock_quantum_parameter] =
                  m_config.quantum / value;
            irt::get_dyn<irt::qss3_square>(square).sigma = date - square.tl;
            schedule_at(m_sim, square, date);
        }
    }

    void finish()
    {
        validate_until(m_end);
    }

    void set_conductance(unsigned edge, double date, double factor)
    {
        set_gain_at(m_edges.at(edge).flux, date, m_config.edges[edge].conductance * factor);
    }

    void set_catchability(unsigned share, double date, double value)
    {
        set_gain_at(m_shares.at(share).intensity, date, value);
    }

    void checkpoint(auto& archive)
    {
        archive(steps, transitions, messages, m_trace, m_grid, m_extra, m_probe_emission,
                m_dates, m_values, m_flux, m_captures, m_mass, m_production, m_total_production,
                m_edge_integrals, m_minimum_stock, m_minimum_density, m_maximum_band_ratio,
                m_maximum_band_date, m_maximum_band_cell, m_maximum_reaction_defect,
                m_maximum_reaction_date, m_maximum_reaction_cell);
        for (auto& edge : m_edges) archive(edge.transfer);
        for (auto& reaction : m_reactions) archive(reaction);
        for (auto& effort : m_efforts) archive(effort);
        // The maps themselves contain pointers to this graph and port IDs.
        // Keep the registration rebuilt by start(), serializing only the jets.
        const auto jets = [&](auto& segments, auto member) {
            std::vector<model_id> keys;
            keys.reserve(segments.size());
            for (const auto& [id, _] : segments) keys.push_back(id);
            std::ranges::sort(keys);
            for (const auto id : keys) archive(segments.at(id).*member);
        };
        jets(m_checked, &checked_segment::segment);
        jets(m_stock_bands, &band_segment::error);
        m_recovery->checkpoint(archive);
    }

    std::size_t transfer_count() const { return m_recovery->transfer_count(); }

    void verify_checkpoint(double day)
    {
        const auto samples = m_dates.size();
        if (samples == 0 || !std::ranges::is_sorted(m_dates) ||
            m_grid > m_grid_count + 1 || m_extra > m_config.observation_days.size() ||
            m_values.size() != samples * 6 * m_cells.size() ||
            m_flux.size() != samples * m_edges.size() ||
            m_captures.size() != samples * 3 * m_shares.size() ||
            m_mass.size() != samples * 3 ||
            (m_config.reaction_observation &&
             (m_production.size() != samples * m_cells.size() ||
              m_edge_integrals.size() != samples * m_edges.size() ||
              m_total_production.size() != samples)) ||
            !m_recovery->valid_checkpoint(samples, day))
            throw run_error("SNAPSHOT_ERROR", "Incoherent Guiers observation or inventory dimensions");
        for (std::size_t i = 0; i < m_cells.size(); ++i) {
            const auto offset = 6 * ((samples - 1) * m_cells.size() + i);
            if (m_values[offset] != read_stock(m_cells[i].stock, day) ||
                m_values[offset + 1] != read_gain(m_cells[i].density, day))
                throw run_error("SNAPSHOT_ERROR", "Closed stock observation differs from the native dump");
        }
        validate_until(day);
    }

    void validate_until(double date)
    {
        for (const auto& [id, check] : m_checked)
            validate_segment(check, date);
        for (const auto& [id, band] : m_stock_bands)
            check_band(band, date);
    }

    template<class Writer>
    void write_frame(Writer& writer, double nominal_effort) const
    {
        const auto day = m_dates.back();
        writer.StartObject();
        writer.Key("day"); writer.Double(day);
        writer.Key("physicalSteps"); writer.Uint64(steps);
        writer.Key("transitions"); writer.Uint64(transitions);
        writer.Key("messages"); writer.Uint64(messages);
        writer.Key("physicalTrace"); writer.String(std::to_string(m_trace).c_str());
        const auto tail = [&](const char* key, const std::vector<double>& data, std::size_t width) {
            writer.Key(key); writer.StartArray();
            for (const auto value : std::span(data).last(width)) writer.Double(value);
            writer.EndArray();
        };
        tail("cells", m_values, 6 * m_cells.size());
        tail("fluxKgDay", m_flux, m_edges.size());
        writer.Key("ecologyObservations"); writer.StartObject();
        writer.Key("version"); writer.Uint(1);
        const auto cells = std::span(m_values).last(6 * m_cells.size());
        const auto state_density = [&](std::size_t i) { return cells[6 * i] / m_config.cells[i].area; };
        writer.Key("stateDensityKgKm2"); writer.StartArray();
        for (std::size_t i = 0; i < m_cells.size(); ++i) writer.Double(state_density(i));
        writer.EndArray();
        writer.Key("stateReconstructedFluxKgDay"); writer.StartArray();
        for (std::size_t i = 0; i < m_config.edges.size(); ++i) {
            const auto& edge = m_config.edges[i];
            const auto& flux = irt::get_dyn<irt::qss3_gain>(m_sim.models.get(m_edges[i].flux));
            writer.Double(flux.k * (state_density(edge.from) - state_density(edge.to)));
        }
        writer.EndArray();
        writer.Key("stockQuantaKg"); writer.StartArray();
        for (const auto& cell : m_cells) {
            const auto& stock = irt::get_dyn<irt::qss3_integrator>(m_sim.models.get(cell.stock));
            writer.Double(stock.dQ);
        }
        writer.EndArray();
        writer.Key("stockDeadlinesDay"); writer.StartArray();
        for (const auto& cell : m_cells) {
            const auto& stock = irt::get_dyn<irt::qss3_integrator>(m_sim.models.get(cell.stock));
            if (std::isfinite(stock.physical_deadline)) writer.Double(stock.physical_deadline);
            else writer.Null();
        }
        writer.EndArray();
        if (m_config.reaction_observation) {
            writer.Key("minimumBiomassKg"); writer.Double(m_minimum_stock);
            writer.Key("minimumDensityKgKm2"); writer.Double(m_minimum_density);
        }
        writer.EndObject();
        tail("shares", m_captures, 3 * m_shares.size());
        tail("mass", m_mass, 3);
        if (m_config.reaction_observation) {
            tail("productionKg", m_total_production, 1);
            tail("edgeIntegralsKg", m_edge_integrals, m_edges.size());
        }
        writer.Key("effectiveKmHours");
        double effort = 0.;
        for (const auto& jet : m_efforts) effort += 24. * jet.integrated(day);
        writer.Double(effort);
        writer.Key("nominalKmHours"); writer.Double(nominal_effort);
        writer.Key("avoidedKmHours"); writer.Double(nominal_effort - effort);
        if (m_config.observation_probe_cell) write_probe(writer);
        if (m_recovery) m_recovery->write_frame(writer, day);
        writer.EndObject();
    }

    double last_sample_day() const { return m_dates.empty() ? -1. : m_dates.back(); }

    template<class Writer>
    void write_transfers(Writer& writer, std::size_t& offset) const { m_recovery->write_transfers(writer, offset); }

    void sample(double date)
    {
        if (m_sim.next_time() <= date)
            throw run_error("OBSERVATION_ERROR", "Coupled date is not physically closed");
        const auto began = graph_native::clock_type::now();
        if (date == next_grid_sample()) m_grid = date == m_end ? m_grid_count + 1 : m_grid + 1;
        if (m_extra < m_config.observation_days.size() && date == m_config.observation_days[m_extra]) ++m_extra;
        const auto columns = 4 + 6 * m_cells.size() + m_edges.size() + 3 * m_shares.size() +
            (m_config.reaction_observation ? 1 + m_cells.size() + m_edges.size() : 0) +
            (m_config.recovery ? m_config.recovery->frame_width() : 0);
        const auto values = (m_dates.size() + 1) * columns;
        if (values > m_config.observation_budget)
            throw run_error("OUTPUT_LIMIT", guiers_budget::exceeded("collected values", values,
                m_config.observation_budget, "GUIERS_OBSERVATION_VALUES"));
        m_dates.push_back(date);
        std::vector<double> diffusion(m_cells.size()), captures(m_cells.size());
        std::vector<long double> net_captures(m_config.recovery ? m_config.recovery->net_boats.size() : 0);
        double mass = 0., caught = 0., initial = 0., production = 0.;
        for (unsigned i = 0; i < m_shares.size(); ++i) {
            const auto& share = m_shares[i];
            const double effort = read_gain(share.effort, date);
            const double rate = read_gain(share.rate, date);
            const double cumulative = read_stock(share.cumulative, date);
            if (rate < -1e-12 || cumulative < -1e-12)
                throw run_error("NUMERICAL_DOMAIN", "Negative native catch at day " + std::to_string(date));
            append(m_captures, effort, rate, cumulative);
            captures[m_config.shares[i].cell] += cumulative;
            caught += cumulative;
            if (m_recovery) net_captures[m_config.shares[i].net] += cumulative;
        }
        for (unsigned i = 0; i < m_edges.size(); ++i) {
            const auto& input = m_config.edges[i];
            const double integral = m_edges[i].transfer.integrated(date);
            if (m_config.reaction_observation) append(m_edge_integrals, integral);
            diffusion[input.from] -= integral;
            diffusion[input.to] += integral;
            append(m_flux, read_gain(m_edges[i].flux, date));
        }
        for (unsigned i = 0; i < m_cells.size(); ++i) {
            const auto& cell = m_cells[i];
            const double stock = read_stock(cell.stock, date);
            const double density = read_gain(cell.density, date);
            if (stock < -1e-12 || density < -1e-12)
                throw run_error("NUMERICAL_DOMAIN", "Negative native biomass or density in cell index " +
                                std::to_string(i) + " at day " + std::to_string(date));
            const auto reaction = m_config.reaction_observation ? m_reactions[i].integrated(date) : 0.;
            if (m_config.reaction_observation) {
                append(m_production, reaction);
                production += reaction;
                m_minimum_stock = std::min(m_minimum_stock, stock);
                m_minimum_density = std::min(m_minimum_density, density);
                if (m_config.band_diagnostics && !m_config.interactive) {
                    const auto& input = m_config.cells[i];
                    const auto expected = input.growth * (density * input.area) * (1. - density / input.kappa);
                    const auto defect = std::abs(m_reactions[i].evaluate(date) - expected);
                    if (defect > m_maximum_reaction_defect) {
                        m_maximum_reaction_defect = defect;
                        m_maximum_reaction_cell = i;
                        m_maximum_reaction_date = date;
                    }
                }
            }
            const auto residual = stock + captures[i] - diffusion[i] - reaction - m_config.cells[i].initial;
            append(m_values, stock, density, read_sum(cell.effort, date),
                   read_sum(cell.harvest, date), diffusion[i], residual);
            mass += stock;
            initial += m_config.cells[i].initial;
        }
        append(m_mass, mass, caught, mass + caught - production - initial);
        if (m_config.reaction_observation) append(m_total_production, production);
        if (m_recovery) m_recovery->sample(date, net_captures, mass, caught, initial, production);
        collection += graph_native::clock_type::now() - began;
    }

    template<class Writer>
    void write(Writer& writer) const
    {
        writer.Key("coupled"); writer.StartObject();
        writer.Key("coreSha256"); writer.String(IRRITATOR_RUNNER_QSS_CORE_SHA256);
        writer.Key("engineVersion"); writer.String(IRRITATOR_RUNNER_ENGINE_VERSION);
        if (m_config.pressure_version) { writer.Key("pressureVersion"); writer.Uint(1); }
        writer.Key("physicalSteps"); writer.Uint64(steps);
        writer.Key("transitions"); writer.Uint64(transitions);
        writer.Key("messages"); writer.Uint64(messages);
        writer.Key("models"); writer.Uint(model_count);
        writer.Key("connections"); writer.Uint(connection_count);
        writer.Key("collectionMs");
        writer.Double(std::chrono::duration<double, std::milli>(collection).count());
        const auto values = [&](const char* key, const std::vector<double>& data) {
            writer.Key(key); writer.StartArray();
            for (const auto value : data) writer.Double(value);
            writer.EndArray();
        };
        values("dates", m_dates);
        values("cells", m_values);
        values("flux", m_flux);
        values("shares", m_captures);
        values("mass", m_mass);
        if (m_config.reaction_observation) {
            writer.Key("reactionVersion"); writer.Uint(1);
            values("productionKg", m_production);
            values("productionTotalKg", m_total_production);
            values("edgeIntegralsKg", m_edge_integrals);
            writer.Key("minimumBiomassKg"); writer.Double(m_minimum_stock);
            writer.Key("minimumDensityKgKm2"); writer.Double(m_minimum_density);
        }
        if (m_config.band_diagnostics) {
            writer.Key("stockBands"); writer.StartObject();
            writer.Key("maximumQuantumRatio"); writer.Double(m_maximum_band_ratio);
            writer.Key("cell"); writer.Uint(m_maximum_band_cell);
            writer.Key("segmentEndDay"); writer.Double(m_maximum_band_date);
            writer.Key("maximumReactionDefectKgDay"); writer.Double(m_maximum_reaction_defect);
            writer.Key("reactionCell"); writer.Uint(m_maximum_reaction_cell);
            writer.Key("reactionDay"); writer.Double(m_maximum_reaction_date);
            writer.EndObject();
        }
        if (m_recovery) m_recovery->write(writer);
        writer.EndObject();
    }

    std::uint64_t steps = 0;
    unsigned model_count = 0, connection_count = 0;

private:
    template<class Writer>
    void write_probe(Writer& writer) const
    {
        const auto index = *m_config.observation_probe_cell;
        const auto& cell = m_cells[index];
        const auto& model = m_sim.models.get(cell.stock);
        const auto& stock = irt::get_dyn<irt::qss3_integrator>(model);
        const auto density = native_segment(cell.density);
        const auto continuous = native_segment(cell.stock);
        const auto jet = [&](const char* key, double origin, const auto& coefficients) {
            writer.Key(key); writer.StartArray(); writer.Double(origin);
            for (const auto value : coefficients) writer.Double(value);
            writer.EndArray();
        };
        const auto deadline = [&](const char* key, double value) {
            writer.Key(key);
            if (std::isfinite(value)) writer.Double(value); else writer.Null();
        };
        writer.Key("qss3Probe"); writer.StartObject();
        writer.Key("cell"); writer.Uint(index);
        writer.Key("areaKm2"); writer.Double(m_config.cells[index].area);
        writer.Key("quantumKg"); writer.Double(stock.dQ);
        deadline("lastTransitionDay", model.tl);
        deadline("nextPhysicalTransitionDay", stock.physical_deadline);
        jet("continuousStock", continuous.origin, continuous.coefficients);
        jet("quantizedStock", stock.physical_origin, std::array{stock.q, stock.mq, stock.pq});
        jet("emittedStock", m_probe_emission.origin, m_probe_emission.jet);
        jet("densityGain", density.origin, density.coefficients);
        writer.EndObject();
    }

    void trace(std::uint64_t word)
    {
        m_trace ^= word;
        m_trace *= 1099511628211ULL;
    }

    struct checked_segment {
        std::string label;
        polynomial segment;
        double* minimum;
        bool nondecreasing;
    };

    struct band_segment {
        polynomial error;
        unsigned cell;
    };

    polynomial stock_error(model_id id) const
    {
        const auto& stock = irt::get_dyn<irt::qss3_integrator>(m_sim.models.get(id));
        return {stock.physical_origin, {stock.X - stock.q, stock.u - stock.mq,
                                        stock.mu / 2. - stock.pq, stock.pu / 3.}};
    }

    void check_band(const band_segment& band, double day)
    {
        if (day <= band.error.origin) return;
        auto opposite = band.error;
        for (auto& coefficient : opposite.coefficients) coefficient = -coefficient;
        const auto extremum = std::max(-band.error.minimum(day), -opposite.minimum(day));
        const auto ratio = extremum / (m_config.quantum * m_config.cells[band.cell].area);
        if (ratio > m_maximum_band_ratio) {
            m_maximum_band_ratio = ratio;
            m_maximum_band_cell = band.cell;
            m_maximum_band_date = day;
        }
    }

    polynomial native_segment(model_id id) const
    {
        const auto& model = m_sim.models.get(id);
        if (model.type == irt::dynamics_type::qss3_integrator) {
            const auto& stock = irt::get_dyn<irt::qss3_integrator>(model);
            return {stock.physical_origin, {stock.X, stock.u, stock.mu / 2., stock.pu / 3.}};
        }
        const auto& gain = irt::get_dyn<irt::qss3_gain>(model);
        return {model.tl, {gain.k * gain.value[0], gain.k * gain.value[1],
                           gain.k * gain.value[2], 0.}};
    }

    void track(model_id id, std::string label, double* minimum = nullptr, bool nondecreasing = false)
    {
        m_checked.emplace(id, checked_segment{std::move(label), native_segment(id),
            m_config.reaction_observation ? minimum : nullptr, nondecreasing});
    }

    static void validate_segment(const checked_segment& check, double date)
    {
        if (date <= check.segment.origin) return;
        const auto minimum = check.segment.minimum(date);
        if (!std::isfinite(minimum) || minimum < -1e-12) {
            std::ostringstream error;
            error.precision(17);
            error << "Negative or non-finite " << check.label << " on [" << check.segment.origin
                  << ", " << date << "], minimum " << minimum << ", jet";
            for (const auto coefficient : check.segment.coefficients)
                error << ' ' << coefficient;
            throw run_error("NUMERICAL_DOMAIN", error.str());
        }
        if (check.minimum) *check.minimum = std::min(*check.minimum, minimum);
        if (check.nondecreasing) {
            const auto [a, b, c, d] = check.segment.coefficients;
            const auto slope = polynomial{check.segment.origin, {b, 2. * c, 3. * d, 0.}}.minimum(date);
            if (!std::isfinite(slope) || slope < -1e-12)
                throw run_error("NUMERICAL_DOMAIN", "Non-monotone " + check.label + " at day " + std::to_string(date));
        }
    }

    template<class Dynamics>
    model_id alloc()
    {
        ++model_count;
        return m_sim.get_id(m_sim.alloc<Dynamics>());
    }

    void connect(model_id from, model_id to, int input = 0, int output = 0)
    {
        require_native(m_sim.connect(m_sim.models.get(from), output, m_sim.models.get(to), input),
                       "INITIALIZATION_ERROR", "Connect coupled ecology");
        ++connection_count;
    }

    void set_gain_at(model_id id, double date, double coefficient)
    {
        auto& model = m_sim.models.get(id);
        auto& gain = irt::get_dyn<irt::qss3_gain>(model);
        if (gain.k == coefficient) return;
        const auto h = date - model.tl;
        gain.value[0] += h * (gain.value[1] + h * gain.value[2]);
        gain.value[1] += 2. * h * gain.value[2];
        gain.k = coefficient;
        m_sim.parameters[id].set_gain(coefficient);
        schedule_at(m_sim, model, date);
    }

    model_id gain(model_id from, double coefficient)
    {
        const auto to = alloc<irt::qss3_gain>();
        m_sim.parameters[to].set_gain(coefficient);
        connect(from, to);
        return to;
    }

    // Same operator graph as the qualified Cell registry and the 7D.2 bench.
    model_id add_growth(model_id stock, const cell_input& input, unsigned cell)
    {
        const auto reaction = alloc<irt::qss3_wsum_2>();
        m_sim.parameters[reaction].set_wsum2(1., -1.);
        const auto linear = alloc<irt::qss3_multiplier>();
        const auto rate = alloc<irt::constant>();
        m_sim.parameters[rate].set_constant(input.growth, 0.);
        connect(rate, linear);
        connect(stock, linear, 1);
        connect(linear, reaction);

        const auto limitation = alloc<irt::qss3_multiplier>();
        const auto rate_over_capacity = alloc<irt::qss3_division>();
        const auto rate_over_kappa = alloc<irt::qss3_division>();
        connect(rate, rate_over_kappa);
        const auto kappa = alloc<irt::constant>();
        m_sim.parameters[kappa].set_constant(input.kappa, 0.);
        connect(kappa, rate_over_kappa, 1);
        connect(rate_over_kappa, rate_over_capacity);
        const auto area = alloc<irt::constant>();
        m_sim.parameters[area].set_constant(input.area, 0.);
        connect(area, rate_over_capacity, 1);
        connect(rate_over_capacity, limitation);
        const auto squared_stock = alloc<irt::qss3_square>();
        set_square_budget(squared_stock, input.area, input.kappa);
        if (m_config.interactive)
            m_reaction_controls.emplace(cell, reaction_control{rate, kappa, squared_stock});
        connect(stock, squared_stock);
        connect(squared_stock, limitation, 1);
        connect(limitation, reaction, 1);
        return reaction;
    }

    void set_square_budget(model_id square, double area, double capacity_density)
    {
        // The logistic term multiplies Q² by r/K. A square error budget
        // K*dQ therefore bounds the corresponding rate error by r*dQ.
        m_sim.parameters[square].reals[irt::qss3_square::discarded_terms_budget_parameter] =
          (capacity_density * area) * (m_config.quantum * area);
    }

    model_id integrator(double initial, double quantum, double relative_stock_quantum = 0.)
    {
        const auto id = alloc<irt::qss3_integrator>();
        auto& parameters = m_sim.parameters[id].set_integrator(initial, quantum);
        parameters.integers[irt::qss3_integrator::check_monotone_crossing_parameter] =
          irt::qss3_integrator::isolate_crossings;
        parameters.integers[irt::qss3_integrator::positive_stock_parameter] = relative_stock_quantum > 0.;
        parameters.reals[irt::qss3_integrator::relative_stock_quantum_parameter] = relative_stock_quantum;
        return id;
    }

    model_id sum(std::vector<model_id> inputs)
    {
        while (inputs.size() > 1) {
            std::vector<model_id> next;
            for (std::size_t i = 0; i < inputs.size(); i += 2) {
                if (i + 1 == inputs.size()) {
                    next.push_back(inputs[i]);
                    break;
                }
                const auto id = alloc<irt::qss3_sum_2>();
                connect(inputs[i], id);
                connect(inputs[i + 1], id, 1);
                next.push_back(id);
            }
            inputs = std::move(next);
        }
        return inputs.empty() ? model_id{} : inputs.front();
    }

    template<class Dynamics>
    double read(model_id id, double date) const
    {
        const auto& model = m_sim.models.get(id);
        const auto value = irt::get_dyn<Dynamics>(model).observation(date, date - model.tl).value;
        if (!std::isfinite(value))
            throw run_error("OBSERVATION_ERROR", "Non-finite coupled observation");
        return value;
    }

    double read_gain(model_id id, double date) const { return read<irt::qss3_gain>(id, date); }
    double read_stock(model_id id, double date) const { return read<irt::qss3_integrator>(id, date); }
    double read_sum(model_id id, double date) const
    {
        if (!irt::is_defined(id)) return 0.;
        const auto& model = m_sim.models.get(id);
        if (model.type == irt::dynamics_type::qss3_gain) return read_gain(id, date);
        // The generic observation method for qss3_sum_2 uses its order-two
        // branch. Read the coefficients of the actual order-three output.
        const auto& v = irt::get_dyn<irt::qss3_sum_2>(model).values;
        const auto h = date - model.tl;
        return v[0] + v[1] + h * (v[2] + v[3] + h * (v[4] + v[5]));
    }

    template<class... Values>
    static void append(std::vector<double>& target, Values... values)
    {
        if (!(std::isfinite(values) && ...))
            throw run_error("OBSERVATION_ERROR", "Non-finite coupled balance");
        (target.push_back(values), ...);
    }

    double next_grid_sample() const
    {
        if (m_grid > m_grid_count) return std::numeric_limits<double>::infinity();
        return m_grid == m_grid_count ? m_end : std::min(m_end, m_grid * m_config.step);
    }

    irt::simulation& m_sim;
    const configuration& m_config;
    double m_end;
    unsigned m_grid_count, m_grid = 0;
    std::size_t m_extra = 0;
    std::uint64_t transitions = 0, messages = 0;
    std::uint64_t m_trace = 14695981039346656037ULL;
    graph_native::clock_type::duration collection{};
    std::vector<cell> m_cells;
    std::vector<edge> m_edges;
    std::vector<integrated_jet> m_reactions;
    std::vector<share> m_shares;
    std::optional<recovery> m_recovery;
    std::unordered_map<irt::output_port_id, unsigned> m_flux_ports;
    irt::output_port_id m_probe_port{};
    integrated_jet m_probe_emission;
    struct pressure_control { model_id source{}, signal{}; };
    std::vector<pressure_control> m_controls;
    struct reaction_control { model_id growth, capacity, square; };
    std::map<unsigned, reaction_control> m_reaction_controls;
    std::unordered_map<irt::output_port_id, unsigned> m_effort_ports;
    std::vector<integrated_jet> m_efforts;
    std::unordered_map<irt::output_port_id, std::size_t> m_reaction_ports;
    std::unordered_map<model_id, checked_segment> m_checked;
    std::unordered_map<model_id, band_segment> m_stock_bands;
    double m_maximum_band_ratio = 0., m_maximum_band_date = 0.;
    unsigned m_maximum_band_cell = 0;
    double m_maximum_reaction_defect = 0., m_maximum_reaction_date = 0.;
    unsigned m_maximum_reaction_cell = 0;
    std::vector<double> m_dates, m_values, m_flux, m_captures, m_mass;
    std::vector<double> m_production, m_total_production, m_edge_integrals;
    double m_minimum_stock = std::numeric_limits<double>::infinity();
    double m_minimum_density = std::numeric_limits<double>::infinity();
};
}
