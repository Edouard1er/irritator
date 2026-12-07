// Copyright (c) 2026 INRAE Distributed under the Boost Software License,
// Version 1.0. (See accompanying file LICENSE_1_0.txt or copy at
// http://www.boost.org/LICENSE_1_0.txt)

#include <irritator/core.hpp>

// The functions of the simulation which dispatch on all the dynamics: defined
// in the header, they were instantiated in each source including core.hpp.

namespace irt {

namespace {

// The positive stationary dates of the error polynomial divide it into
// monotone intervals. Use the product of the derivative's roots to recover
// the smaller date without subtracting nearly equal terms.
std::array<time, 2> error_extrema(real cubic, real quadratic, real linear) noexcept
{
    constexpr auto infinity = time_domain<time>::infinity;
    const auto positive = [](time t) { return t > zero ? t : infinity; };
    if (cubic == zero)
        return { quadratic == zero ? infinity : positive((-linear / two) / quadratic),
                 infinity };

    int ea, eb, ec;
    const auto a = std::frexp(cubic, &ea) * three;
    const auto b = std::frexp(quadratic, &eb);
    const auto c = std::frexp(linear, &ec);
    const auto product_exponent = ea + ec;
    const auto square_exponent = 2 * eb;
    auto scale = b == zero ? product_exponent :
                 c == zero ? square_exponent : std::max(product_exponent, square_exponent);
    if (scale % 2 != 0)
        ++scale;
    const auto square = b * std::scalbn(b, square_exponent - scale);
    const auto product = a * std::scalbn(c, product_exponent - scale);
    const auto discriminant = square - product;
    if (discriminant < zero || (b == zero && discriminant == zero))
        return { infinity, infinity };

    // Form the numerator at the same scale as sqrt(discriminant).
    const auto numerator = -std::scalbn(b, eb - scale / 2) -
                           std::copysign(std::sqrt(discriminant), b);
    auto first = positive(std::scalbn(numerator / a, scale / 2 - ea));
    auto second = positive(std::scalbn(c / numerator, ec - scale / 2));
    if (second < first)
        std::swap(first, second);
    return { first, second };
}

real crossing_residual(real cubic, real quadratic, real linear, real gap,
                       time t, real direction) noexcept
{
    const auto a = ((cubic * t) * t) * t;
    const auto b = (quadratic * t) * t;
    const auto c = linear * t;
    const auto scale = std::max({ std::abs(a), std::abs(b), std::abs(c), gap });
    if (std::isnormal(scale) && scale <= std::numeric_limits<real>::max() / four)
        return (direction * ((a + b) + c) - gap) / scale;

    // In the exponent tails, align the four terms before adding. This also
    // lets the search examine durations near the endpoints of binary64.
    int ea, eb, ec, eg, et;
    const auto ma = std::frexp(cubic, &ea);
    const auto mb = std::frexp(quadratic, &eb);
    const auto mc = std::frexp(linear, &ec);
    const auto mg = std::frexp(gap, &eg);
    const auto mt = std::frexp(t, &et);
    ea += 3 * et;
    eb += 2 * et;
    ec += et;
    auto exponent = std::numeric_limits<int>::min();
    if (ma != zero) exponent = std::max(exponent, ea);
    if (mb != zero) exponent = std::max(exponent, eb);
    if (mc != zero) exponent = std::max(exponent, ec);
    if (mg != zero) exponent = std::max(exponent, eg);
    if (exponent == std::numeric_limits<int>::min()) return zero;
    const auto term = [exponent](real mantissa, int power) {
        return mantissa == zero ? zero : std::scalbn(mantissa, power - exponent);
    };
    return direction * ((term(ma * mt * mt * mt, ea) + term(mb * mt * mt, eb)) +
                        term(mc * mt, ec)) - term(mg, eg);
}

} // namespace

time abstract_integrator<3>::outward_crossing(real cubic, real quadratic,
                                              real linear, real gap,
                                              real lower_gap, time historical) noexcept
{
    constexpr auto infinity = time_domain<time>::infinity;
    constexpr auto largest = std::numeric_limits<time>::max();
    constexpr auto envelope = 8 * std::numeric_limits<real>::epsilon();
    if (!(std::isfinite(cubic) && std::isfinite(quadratic) &&
          std::isfinite(linear) && std::isfinite(gap)))
        return historical;

    const auto first_term = linear != zero ? linear : quadratic != zero ? quadratic : cubic;
    if ((gap == zero && first_term > zero) || (lower_gap == zero && first_term < zero))
        return zero;
    if (first_term == zero)
        return infinity;
    if (quadratic == zero && cubic == zero) {
        const auto duration = (linear > zero ? gap : lower_gap) / std::abs(linear);
        return std::max(duration, std::numeric_limits<real>::denorm_min());
    }

    const auto [first, second] = error_extrema(cubic, quadratic, linear);
    const auto upper = [&](time t) {
        return crossing_residual(cubic, quadratic, linear, gap, t, one);
    };
    const auto lower = [&](time t) {
        return crossing_residual(cubic, quadratic, linear, lower_gap, t, -one);
    };
    // A double zero of the derivative is a stationary inflection.
    if (first == second && std::isfinite(first) &&
        ((cubic > zero && upper(first) == zero) ||
         (cubic < zero && std::isfinite(lower_gap) && lower(first) == zero)))
        return first;

    time start = zero;
    for (const auto end : { first, second, largest }) {
        if (!std::isfinite(end) || end <= start)
            continue;
        const auto bound = end == largest ? zero : envelope;
        const auto exits_above = upper(end) > bound;
        const auto exits_below = !exits_above && std::isfinite(lower_gap) && lower(end) > bound;
        if (exits_above || exits_below) {
            const auto residual = [&](time t) { return exits_above ? upper(t) : lower(t); };
            if (historical > start && historical <= end &&
                std::abs(residual(historical)) <= envelope)
                return historical;

            auto low = std::bit_cast<std::uint64_t>(start);
            auto high = std::bit_cast<std::uint64_t>(end);
            while (high - low > 1) {
                const auto middle = low + (high - low) / 2;
                if (residual(std::bit_cast<time>(middle)) >= zero)
                    high = middle;
                else
                    low = middle;
            }
            return std::bit_cast<time>(high);
        }
        start = end;
    }
    return infinity;
}

status simulation::watch(const model_id id) noexcept
{
    auto* mdl = models.try_to_get(id);
    if (not mdl)
        return make_error(simulation_errc::watch_model_error);

    const auto can_tell = dispatch(*mdl, []<typename Dynamics>(Dynamics&) {
        return has_output_port<Dynamics> or
               has_watched_value_function<Dynamics>;
    });

    if (not can_tell)
        return make_error(simulation_errc::watch_model_error);

    const auto index = get_index(id);
    const auto word  = index >> 6;

    if (std::cmp_greater_equal(word, m_watched.size()) and
        not m_watched.resize(word + 1u, u64{ 0 }))
        return make_error(simulation_errc::watched_events_full);

    const auto bit = u64{ 1 } << (index & 63u);
    if ((m_watched[word] & bit) == 0u) {
        m_watched[word] |= bit;
        ++m_watched_count;
    }

    return success();
}

status simulation::make_watched_lambda(model& mdl) noexcept
{
    const auto id = models.get_id(mdl);

    return dispatch(mdl, [&]<typename Dynamics>(Dynamics& dyn) -> status {
        if constexpr (has_lambda_function<Dynamics> and
                      has_output_port<Dynamics>) {
            // A message to an output port without connection is dropped by
            // send_message(): the watched outputs get a port, even after a
            // rewind to a snapshot taken before the watch.
            for (auto& y : dyn.y) {
                if (not output_ports.try_to_get(y)) {
                    if (not output_ports.can_alloc(1) and
                        not output_ports.grow<2, 1>())
                        return make_error(
                          simulation_errc::output_ports_container_full);

                    y = output_ports.get_id(output_ports.alloc());
                }
            }

            const auto first = active_output_ports.size();
            irt_check(dyn.lambda(*this));

            for (auto i = first, e = active_output_ports.size(); i != e; ++i)
                for (i32 p = 0, n = length(dyn.y); p != n; ++p)
                    if (dyn.y[p] == active_output_ports[i])
                        irt_check(push_watched_event(
                          id, p, active_output_messages[i][0]));
        }

        return success();
    });
}

void simulation::deallocate(model_id id) noexcept
{
    auto* mdl = models.try_to_get(id);
    debug::ensure(mdl);

    zero_ta_models.erase(std::remove(zero_ta_models.begin(), zero_ta_models.end(), id),
                         zero_ta_models.end());
    unwatch(id);

    unobserve(*mdl);

    dispatch(*mdl, [this]<typename Dynamics>(Dynamics& dyn) {
        this->do_deallocate<Dynamics>(dyn);
    });

    sched.free(*mdl);
    models.free(*mdl);
}

status simulation::connect(model&       src,
                           int          port_src,
                           const model& dst,
                           int          port_dst) noexcept
{
    const auto valid_source = dispatch(src, [port_src]<typename D>(const D& dyn) {
        if constexpr (has_output_port<D>) return port_src >= 0 and port_src < length(dyn.y);
        else return false;
    });
    const auto valid_target = dispatch(dst, [port_dst]<typename D>(const D& dyn) {
        if constexpr (has_input_port<D>) return port_dst >= 0 and port_dst < length(dyn.x);
        else return false;
    });
    if (not valid_source) return make_error(simulation_errc::output_port_error);
    if (not valid_target) return make_error(simulation_errc::input_port_error);

    if (not is_ports_compatible(src, port_src, dst, port_dst))
        return make_error(simulation_errc::connection_incompatible);

    if (not can_connect(src, port_src, dst, port_dst))
        return make_error(simulation_errc::connection_already_exists);

    auto ret = dispatch(dst, [&]<typename Dynamics>(Dynamics& dyn) -> status {
        if constexpr (has_input_port<Dynamics>) {
            if (0 <= port_dst and port_dst < length(dyn.x))
                return success();

            return make_error(simulation_errc::input_port_error);
        }

        irt::unreachable();
    });

    if (ret.has_error())
        return ret.error();

    return dispatch(src, [&]<typename Dynamics>(Dynamics& dyn) -> status {
        if constexpr (has_output_port<Dynamics>) {
            return connect(dyn.y[port_src], get_id(dst), port_dst);
        }

        irt::unreachable();
    });
}

bool simulation::can_connect(const model& src,
                             int          port_src,
                             const model& dst,
                             int          port_dst) const noexcept
{
    return dispatch(src, [&]<typename Dynamics>(Dynamics& dyn) -> bool {
        if constexpr (has_output_port<Dynamics>) {
            if (const auto* y = output_ports.try_to_get(dyn.y[port_src])) {
                for (const auto& elem : y->connections)
                    if (elem.model == get_id(dst) and
                        elem.port_index == port_dst)
                        return false;

                for (const auto* block = nodes.try_to_get(y->next); block;
                     block             = nodes.try_to_get(block->next)) {

                    for (const auto& elem : block->nodes)
                        if (elem.model == get_id(dst) and
                            elem.port_index == port_dst)
                            return false;
                }
            }
        }

        return true;
    });
}

void simulation::disconnect(model& src,
                            int    port_src,
                            model& dst,
                            int    port_dst) noexcept
{
    dispatch(src, [&]<typename Dynamics>(Dynamics& dyn) noexcept {
        if constexpr (has_output_port<Dynamics>) {
            if (auto* y = output_ports.try_to_get(dyn.y[port_src])) {
                for (auto it = y->connections.begin();
                     it != y->connections.end();) {
                    if (it->model == models.get_id(dst) and
                        it->port_index == port_dst) {
                        y->connections.swap_pop_back(it);
                        return;
                    } else {
                        ++it;
                    }
                }

                block_node* prev = nullptr;

                for (auto* block = nodes.try_to_get(y->next); block;
                     block       = nodes.try_to_get(block->next)) {

                    auto connection_deleted = false;
                    for (auto it = block->nodes.begin();
                         it != block->nodes.end();) {
                        if (it->model == models.get_id(dst) &&
                            it->port_index == port_dst) {
                            block->nodes.swap_pop_back(it);
                            connection_deleted = true;
                            break;
                        } else {
                            ++it;
                        }
                    }

                    if (connection_deleted and block->nodes.empty()) {
                        if (prev != nullptr) {
                            prev->next = block->next;
                            nodes.free(*block);
                            block = prev;
                        } else {
                            if (auto* next_block = nodes.try_to_get(
                                  block->next)) {
                                block->nodes = next_block->nodes;
                                block->next  = next_block->next;
                                nodes.free(*next_block);
                            } else {
                                nodes.free(*block);
                                y->next = undefined<block_node_id>();
                                break;
                            }
                        }
                    } else {
                        prev = block;
                    }
                }
            }
        }
    });
}

status simulation::initialize() noexcept
{
    irt_check(materialize_observer_couplings(*this));

    last_valid_t = limits.begin();
    t            = limits.begin();

    clean();

    for (auto& h : hsms)
        h.flags.set(hierarchical_state_machine::option::use_source,
                    h.compute_is_using_source());

    bool has_generator = false;
    for (auto& mdl : models) {
        irt_check(make_initialize(mdl, t));
        has_generator |= mdl.type == dynamics_type::generator;
    }

    // Only graphs using the original relative adjustments need the old
    // generator recurrence. Ordinary clocks keep the parent time advance.
    if (has_generator)
        for (auto& port : output_ports)
            port.for_each(models, nodes, [](model& dst, model_id, int input) {
                if (dst.type == dynamics_type::generator and input >= generator::x_add_tr)
                    get_dyn<generator>(dst).flags.set(generator::option::legacy_modulation, true);
            });

    for (auto& obs : observers) {
        obs.reset();
        observers.get<resampler>(observers.get_id(obs)).reset();

        if (auto* mdl = models.try_to_get(obs.model())) {
            dispatch(*mdl, [&]<typename Dynamics>(Dynamics& dyn) {
                if constexpr (has_observation_function<Dynamics>) {
                    obs.observe(dyn.observation(t, t - mdl->tl));
                }
            });
        } else {
            observers.free(observers.get_id(obs));
        }
    }

    return success();
}

status simulation::make_initialize(model& mdl, time t) noexcept
{
    return dispatch(
      mdl, [this, &mdl, t]<typename Dynamics>(Dynamics& dyn) -> status {
          return this->make_initialize(mdl, dyn, t);
      });
}

status simulation::make_transition(model& mdl, time t) noexcept
{
    return dispatch(mdl, [this, &mdl, t]<typename Dynamics>(Dynamics& dyn) {
        return this->make_transition(mdl, dyn, t);
    });
}

status simulation::make_lambda(model& mdl) noexcept
{
    if (m_watched_count > 0 and is_watched_index(get_index(models.get_id(mdl))))
        return make_watched_lambda(mdl);

    return dispatch(mdl, [this]<typename Dynamics>(Dynamics& dyn) -> status {
        if constexpr (has_lambda_function<Dynamics> and
                      has_output_port<Dynamics>)
            return dyn.lambda(*this);
        else
            return success();
    });
}

status simulation::finalize() noexcept
{
    const auto now = current_time();
    const auto end = time_domain<time>::is_infinity(now) ? last_time() : now;
    debug::ensure(std::isfinite(end));

    for (auto& mdl : models) {
        observer* obs = nullptr;
        if (is_defined(mdl.obs_id))
            obs = observers.try_to_get(mdl.obs_id);

        auto ret = dispatch(mdl, [&]<typename Dynamics>(Dynamics& dyn) {
            return this->make_finalize(dyn, obs, end);
        });

        irt_check(ret);
    }

    return success();
}

status simulation::run() noexcept
{
    debug::ensure(std::isfinite(t.load()));

    immediate_models.clear();
    transitions.clear();
    immediate_observers.clear();

    last_valid_t = t;
    t            = next_time();

    if (limits.expired(t)) {
        t = limits.end();
        return success();
    }

    for (const auto id : zero_ta_models)
        immediate_models.emplace_back(id);
    zero_ta_models.clear();

    if (not sched.empty() and sched.tn() == t)
        sched.pop(immediate_models);

    if (immediate_models.empty())
        return success();

    // A step of Parallel DEVS: the outputs of all the imminent models, the
    // routing of the messages, then one transition for each imminent or
    // receiving model with its bag.
    active_output_ports.clear();
    active_output_messages.clear();
    for (const auto id : immediate_models) {
        if (auto* mdl = models.try_to_get(id); mdl) {
            if (not transitions.push(mdl->type, id))
                return make_error(simulation_errc::emitting_output_ports_full);
            irt_check(make_lambda(*mdl));
        }
    }

    // First, we compute the input_port::capacity and record the input port of
    // each message. A receiver still in the scheduler is not imminent: it
    // leaves the scheduler to make its transition in this step.
    deliveries.clear();
    bool full = false;

    for (u32 i = 0, e = static_cast<u32>(active_output_ports.size()); i != e;
         ++i) {
        auto* y = output_ports.try_to_get(active_output_ports[i]);
        if (not y)
            continue;

        y->for_each(
          models, nodes,
          [&](model& mdl, const model_id mdl_id, const auto port_index) {
              dispatch(mdl, [&]<typename Dynamics>(Dynamics& dyn) {
                  if constexpr (has_input_port<Dynamics>) {
                      auto& x = dyn.x[port_index];

                      // The ports of a model are reset by its transition: the
                      // first message of the step for a model not imminent. An
                      // imminent model has tn equal to t. The receiver stays
                      // in the scheduler: the pop of this step is done and
                      // make_transition moves its node only once.
                      if (x.capacity == 0 and mdl.tn != t and
                          std::ranges::all_of(dyn.x, [](const auto& p) {
                              return p.capacity == 0;
                          })) {
                          debug::ensure(mdl.handle != invalid_heap_handle);

                          if (not transitions.push(mdl.type, mdl_id))
                              full = true;
                      }

                      x.capacity += 1u;
                      x.position = 0u;
                      x.size     = 0u;

                      // Written field by field: a temporary delivery written in
                      // two stores then copied by one 16 bytes load defeats the
                      // store forwarding of the processor.
                      if (auto* d = deliveries.emplace_back(); d) {
                          d->port    = &x;
                          d->message = i;
                      } else {
                          full = true;
                      }
                  }
              });
          });
    }

    if (full)
        return make_error(simulation_errc::emitting_output_ports_full);

    // Then, we copy the @c active_output_messages on the @c message_buffer
    // according to the @c input_port::capacity: the messages of a port follow
    // each other.
    message_buffer.resize(deliveries.size());
    u32 global_position = 0;

    for (const auto& d : deliveries) {
        auto& x = *d.port;

        if (x.size == 0) {
            x.position = global_position;
            global_position += x.capacity;
        }

        message_buffer[x.position + x.size] = active_output_messages[d.message];
        ++x.size;

        if (x.size == x.capacity)
            detail::sort_bag(
              std::span(message_buffer.data() + x.position, x.size));
    }

    for (const auto type : transitions.types())
        for (const auto id : transitions.models(type))
            irt_check(make_transition(models.get(id), t));

    return success();
}

model& simulation::clone(const model& mdl) noexcept
{
    fatal::ensure(models.can_alloc(1));

    auto& new_mdl  = models.alloc();
    new_mdl.type   = mdl.type;
    new_mdl.handle = invalid_heap_handle;

    dispatch(new_mdl, [&]<typename Dynamics>(Dynamics& dyn) -> void {
        const auto& src_dyn = get_dyn<Dynamics>(mdl);
        std::construct_at(&dyn, src_dyn);

        parameters[models.get_id(new_mdl)] = parameters[models.get_id(mdl)];

        if constexpr (has_input_port<Dynamics>)
            for (int i = 0, e = length(dyn.x); i != e; ++i)
                dyn.x[i].reset();

        if constexpr (has_output_port<Dynamics>)
            for (int i = 0, e = length(dyn.y); i != e; ++i)
                dyn.y[i] = undefined<output_port_id>();

        if constexpr (requires { dyn.reply_count; } or
                      std::is_same_v<Dynamics, state_observer>) {
            new_mdl.tl = mdl.tl;
            new_mdl.tn = mdl.tn;
            new_mdl.absolute_tn = mdl.absolute_tn;
            // A clone is detached/unscheduled as before, but must own the
            // runtime command state it will resume after graph preparation.
            // Copy transport into a separate range before run() can reuse it.
            sz count = 0;
            for (const auto& port : src_dyn.x) count += port.size;
            fatal::ensure(message_buffer.reserve(message_buffer.size() + count));
            for (int i = 0; i < length(dyn.x); ++i) {
                const auto old = src_dyn.x[i];
                dyn.x[i] = old;
                dyn.x[i].position = static_cast<u32>(message_buffer.size());
                for (u32 j = 0; j < old.size; ++j) {
                    const auto msg = message_buffer[old.position + j];
                    message_buffer.push_back(msg);
                }
            }
            if (const auto* stored = event_states.get(models.get_id(mdl))) {
                auto owned = *stored;
                if constexpr (std::is_same_v<Dynamics, state_observer>) {
                    // Outstanding requests sent by the original owner cannot
                    // answer the new one. Reissue once using its fresh ID.
                    owned.pending.erase(std::remove_if(owned.pending.begin(), owned.pending.end(),
                        [](const auto& p) { return p.port == 2; }), owned.pending.end());
                    const auto owner = static_cast<real>(models.get_id(new_mdl));
                    for (const auto& read : owned.observer_reads) if (not read.ready) {
                        fatal::ensure(owned.pending.reserve(owned.pending.size() + 1));
                        owned.pending.push_back(event_emission{2, message{read.ticket, owner, 0}});
                    }
                    if (not owned.pending.empty()) {
                        dyn.sigma = zero;
                        new_mdl.tn = current_time();
                    }
                }
                fatal::ensure(event_states.data.reserve(event_states.size() + 1));
                event_states.set(models.get_id(new_mdl), owned);
            }
        }
    });

    return new_mdl;
}

model& simulation::alloc(dynamics_type type) noexcept
{
    fatal::ensure(models.can_alloc(1));

    auto& mdl  = models.alloc();
    mdl.type   = type;
    mdl.handle = invalid_heap_handle;

    dispatch(mdl, []<typename Dynamics>(Dynamics& dyn) -> void {
        std::construct_at(&dyn);

        if constexpr (has_input_port<Dynamics>)
            for (int i = 0, e = length(dyn.x); i != e; ++i)
                dyn.x[i].reset();

        if constexpr (has_output_port<Dynamics>)
            for (int i = 0, e = length(dyn.y); i != e; ++i)
                dyn.y[i] = undefined<output_port_id>();

        if constexpr (std::is_same_v<Dynamics, hsm_wrapper>) {
            dyn.id = undefined<hsm_id>();
        }
    });

    return mdl;
}

} // namespace irt
