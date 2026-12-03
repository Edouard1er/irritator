#pragma once

#include <irritator/core.hpp>

namespace irt {

struct n2_state {
    struct edge { unsigned from, to; double forward, reverse; };
    struct share { unsigned net, cell; double per_day; };
    struct quantities {
        std::vector<double> stock, catch_kg, flux_kg;
    };

    std::vector<edge> edges;
    std::vector<share> shares;
    std::vector<double> initial, area, component_scale;
    std::vector<unsigned char> active, left_active;
    quantities left, right;
    std::vector<double> a, b, work, mean, loss, local_residual, received, incoming;
    std::vector<double> capture, flux, rate, flux_rate;

    double end = 0, courant = 0.04, diffusion_factor = 1;
    double date = 0, interval_start = 0, lambda = 0, left_diffusion_factor = 1;
    double proposed = 0, min_stock = INFINITY, min_positive = INFINITY;
    double min_mean_density = INFINITY, min_rate = INFINITY, max_courant = 0;
    double max_global = 0, max_local = 0, max_scaled_local = 0, max_scaled_step = 0, max_component_residual = 0;
    double min_step = INFINITY, max_step = 0;
    unsigned steps = 0, guards = 0, cuts = 0, confluences = 0, input_messages = 0;
    unsigned output_messages = 0, atom_transitions = 0, publications = 0, projections = 0;
    unsigned positive_confluences = 0, stages = 0;
    uint64_t stage_transfers = 0;
    bool transfer_ports = false;
    const char* failure = nullptr;
    std::chrono::steady_clock::duration numerical{};

    void prepare();
    bool update_rates() noexcept;
    bool commit(double until) noexcept;
    bool euler(const std::vector<double>& from, std::vector<double>& to, double h) noexcept;
};

} // namespace irt
