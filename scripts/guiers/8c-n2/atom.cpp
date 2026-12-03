#include "state.hpp"

#include <numeric>

namespace irt {
namespace {

bool nonnegative(double value) noexcept { return std::isfinite(value) && value >= 0; }
double sum(const std::vector<double>& values) noexcept
{
    return std::accumulate(values.begin(), values.end(), 0.);
}

double scaled(double value, double scale) noexcept
{
    if (scale != 0) return std::abs(value) / scale;
    return value == 0 ? 0 : INFINITY;
}

} // namespace

void n2_state::prepare()
{
    left = right = {initial, std::vector<double>(shares.size()), std::vector<double>(edges.size())};
    for (auto* values : {&a, &b, &work, &mean, &loss, &local_residual, &received, &incoming})
        values->resize(initial.size());
    capture.resize(shares.size());
    left_active = active;
    rate.resize(shares.size());
    flux.resize(edges.size());
    flux_rate.resize(edges.size());
    std::vector<size_t> parent(initial.size());
    std::iota(parent.begin(), parent.end(), 0);
    const auto root = [&parent](size_t i) {
        while (parent[i] != i) {
            parent[i] = parent[parent[i]];
            i = parent[i];
        }
        return i;
    };
    for (const auto& edge : edges)
        if (edge.forward > 0) parent[root(edge.from)] = root(edge.to);
    component_scale.resize(initial.size());
    for (size_t i = 0; i < initial.size(); ++i)
        component_scale[root(i)] = std::max(component_scale[root(i)], initial[i]);
    for (size_t i = 0; i < initial.size(); ++i) component_scale[i] = component_scale[root(i)];
    for (const double value : initial) {
        min_stock = std::min(min_stock, value);
        if (value > 0) min_positive = std::min(min_positive, value);
    }
}

bool n2_state::update_rates() noexcept
{
    std::ranges::fill(loss, 0.);
    for (const auto& [from, to, forward, reverse] : edges) {
        loss[from] += diffusion_factor * forward;
        loss[to] += diffusion_factor * reverse;
    }
    for (const auto& share : shares)
        if (active[share.net]) loss[share.cell] += share.per_day;
    lambda = *std::ranges::max_element(loss);
    return nonnegative(lambda);
}

bool n2_state::euler(const std::vector<double>& from, std::vector<double>& to, double h) noexcept
{
    for (size_t i = 0; i < from.size(); ++i) to[i] = from[i] * std::fma(-h, loss[i], 1.);
    for (const auto& edge : edges) {
        to[edge.to] += (h * (diffusion_factor * edge.forward)) * from[edge.from];
        to[edge.from] += (h * (diffusion_factor * edge.reverse)) * from[edge.to];
    }
    return std::ranges::all_of(to, nonnegative);
}

bool n2_state::commit(double until) noexcept
{
    const auto began = std::chrono::steady_clock::now();
    const double h = until - date;
    if (steps == 500'000) { failure = "INTEGRATION_LIMIT"; return false; }
    if (!(h > 0 && h * lambda <= courant)) { failure = "CONSUMED_DURATION"; return false; }
    interval_start = date;
    left_diffusion_factor = diffusion_factor;
    left_active = active;
    left = right;
    const auto& stock = left.stock;
    if (lambda > 0) {
        if (!euler(stock, a, h) || !euler(a, work, h)) return false;
        for (size_t i = 0; i < stock.size(); ++i) b[i] = std::lerp(stock[i], work[i], 0.25);
        if (!euler(b, work, h)) return false;
        stages += 3;
        for (size_t i = 0; i < stock.size(); ++i) right.stock[i] = std::lerp(stock[i], work[i], 2. / 3.);
        stage_transfers += 3 * (2 * edges.size() + std::ranges::count_if(shares, [&](const share& sh) {
            return active[sh.net] && sh.per_day > 0;
        }));
    } else {
        a = b = stock;
    }
    std::ranges::fill(incoming, 0.);
    for (size_t i = 0; i < stock.size(); ++i) {
        mean[i] = std::lerp(std::midpoint(stock[i], a[i]), b[i], 2. / 3.);
        const double density = mean[i] / area[i];
        if (!nonnegative(right.stock[i]) || !nonnegative(density) || !nonnegative(right.stock[i] / area[i])) return false;
        min_mean_density = std::min(min_mean_density, density);
        min_stock = std::min(min_stock, right.stock[i]);
        if (right.stock[i] > 0) min_positive = std::min(min_positive, right.stock[i]);
        local_residual[i] = right.stock[i] - stock[i];
    }
    for (size_t j = 0; j < shares.size(); ++j) {
        const auto& share = shares[j];
        rate[j] = active[share.net] ? share.per_day * mean[share.cell] : 0.;
        capture[j] = h * rate[j];
        right.catch_kg[j] += capture[j];
        if (!nonnegative(rate[j]) || !nonnegative(right.catch_kg[j])) return false;
        min_rate = std::min(min_rate, rate[j]);
        local_residual[share.cell] += capture[j];
    }
    for (size_t j = 0; j < edges.size(); ++j) {
        const auto& [from, to, forward, reverse] = edges[j];
        const double go = (diffusion_factor * forward) * mean[from];
        const double back = (diffusion_factor * reverse) * mean[to];
        if (!nonnegative(go) || !nonnegative(back)) return false;
        flux_rate[j] = go - back;
        flux[j] = h * flux_rate[j];
        right.flux_kg[j] += flux[j];
        if (!std::isfinite(right.flux_kg[j])) return false;
        local_residual[from] += flux[j];
        local_residual[to] -= flux[j];
        incoming[from] += h * back;
        incoming[to] += h * go;
    }
    for (size_t i = 0; i < stock.size(); ++i) {
        max_scaled_step = std::max(max_scaled_step, scaled(local_residual[i], stock[i] + incoming[i]));
        received[i] += incoming[i];
        local_residual[i] = right.stock[i] - initial[i];
    }
    for (size_t j = 0; j < shares.size(); ++j) local_residual[shares[j].cell] += right.catch_kg[j];
    for (size_t j = 0; j < edges.size(); ++j) {
        local_residual[edges[j].from] += right.flux_kg[j];
        local_residual[edges[j].to] -= right.flux_kg[j];
    }
    for (size_t i = 0; i < stock.size(); ++i) {
        max_local = std::max(max_local, std::abs(local_residual[i]));
        max_scaled_local = std::max(max_scaled_local, scaled(local_residual[i], initial[i] + received[i]));
        max_component_residual = std::max(max_component_residual, scaled(local_residual[i], component_scale[i]));
    }
    max_global = std::max(max_global, std::abs(sum(right.stock) + sum(right.catch_kg) - sum(initial)));
    max_courant = std::max(max_courant, h * lambda);
    min_step = std::min(min_step, h);
    max_step = std::max(max_step, h);
    ++steps;
    date = until;
    numerical += std::chrono::steady_clock::now() - began;
    return true;
}

status n2_conservative::initialize(simulation& sim) noexcept
{
    if (!state || state->initial.empty() || x.size() != state->active.size() + 2 || !state->update_rates())
        return make_error(simulation_errc::ta_abnormal);
    state->date = sim.current_time();
    // A zero-time initialization lets initial HSM outputs at the same date
    // enter the ordinary receiver path before the first physical advance.
    deadline = state->date;
    sigma = 0.;
    return success();
}

status n2_conservative::transition(simulation& sim, time t, time, time remaining) noexcept
{
    auto& s = *state;
    ++s.atom_transitions;
    const bool advanced = t > s.date;
    if (advanced && !s.commit(t)) {
        if (!s.failure) s.failure = "NUMERICAL_DOMAIN";
        return make_error(simulation_errc::ta_abnormal);
    }
    bool has_input = false;
    for (size_t i = 0; i < x.size(); ++i) {
        const auto bag = get_message(sim, x[i]);
        if (bag.empty()) continue;
        has_input = true;
        s.input_messages += static_cast<unsigned>(bag.size());
        if (i == s.active.size()) continue; // Relève: cut, but no change in immersion.
        const double value = bag.front()[0];
        if (!nonnegative(value) || value > 1. || std::ranges::any_of(bag, [value](const message& m) {
            return m[0] != value;
        })) {
            s.failure = "CONFLICTING_INPUT";
            return make_error(simulation_errc::ta_abnormal);
        }
        if (i < s.active.size()) s.active[i] = value != 0.;
        else s.diffusion_factor = value;
    }
    if (has_input && advanced && remaining > 0) ++s.cuts;
    if (has_input && remaining == 0) {
        ++s.confluences;
        if (advanced) ++s.positive_confluences;
    }
    if (has_input && !s.update_rates()) {
        s.failure = "NUMERICAL_DOMAIN";
        return make_error(simulation_errc::ta_abnormal);
    }

    publishing = advanced;
    if (publishing) deadline = t;
    else if (t == s.end) deadline = INFINITY;
    else {
        ++s.guards;
        s.proposed = std::min(s.end - t, s.lambda > 0. ? s.courant / s.lambda : INFINITY);
        deadline = s.proposed == s.end - t ? s.end : t + s.proposed;
        if (deadline <= t) {
            s.failure = "ABSORBED_DURATION";
            return make_error(simulation_errc::ta_abnormal);
        }
        if ((deadline - t) * s.lambda > s.courant) {
            deadline = std::nextafter(deadline, t);
            ++s.projections;
        }
        if (!(deadline > t && deadline <= s.end && (deadline - t) * s.lambda <= s.courant)) {
            s.failure = "NO_ADMISSIBLE_DATE";
            return make_error(simulation_errc::ta_abnormal);
        }
    }
    sigma = deadline - t;
    return success();
}

status n2_conservative::lambda(simulation& sim) noexcept
{
    if (!publishing) return success();
    auto& s = *state;
    ++s.publications;
    ++s.output_messages;
    irt_check(send_message(sim, y[0], s.date, s.interval_start));
    if (s.transfer_ports) {
        for (size_t i = 0; i < s.capture.size(); ++i) {
            irt_check(send_message(sim, y[1], s.capture[i], static_cast<double>(i), s.rate[i]));
            ++s.output_messages;
        }
        for (size_t i = 0; i < s.flux.size(); ++i) {
            irt_check(send_message(sim, y[2], s.flux[i], static_cast<double>(i), s.flux_rate[i]));
            ++s.output_messages;
        }
    }
    return success();
}

} // namespace irt
