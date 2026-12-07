// Native graph preparation only. No call from an atomic transition.
namespace {
bool observer_qss(const model& m) noexcept
{
    return m.type == dynamics_type::qss1_integrator or m.type == dynamics_type::qss2_integrator or m.type == dynamics_type::qss3_integrator;
}

template<class F> void observer_edges(const simulation& sim, F&& f) noexcept
{
    for (const auto& m : sim.models) dispatch(m, [&]<class D>(const D& dyn) {
        if constexpr (has_output_port<D>) for (int op = 0; op < length(dyn.y); ++op)
            sim.for_each(dyn.y[op], [&](const model& dst, int ip) { f(m, op, dst, ip); });
    });
}

struct observer_binding {
    model_id source = undefined<model_id>();
    bool request = false;
    bool reply = false;
};

model_id observer_source(const simulation& sim, const state_observer& observer) noexcept
{
    auto source = undefined<model_id>();
    sim.for_each(observer.y[2], [&](const model& dst, int ip) {
        if (observer_qss(dst) and ip == 2) source = sim.models.get_id(dst);
    });
    if (is_defined(source)) return source;

    // Individual initialization can occur before graph materialization.
    const auto id = sim.get_id(observer);
    observer_edges(sim, [&](const model& src, int, const model& dst, int ip) {
        if (ip == 0 and sim.models.get_id(dst) == id) source = sim.models.get_id(src);
    });
    return source;
}

status inspect_observer_couplings(const simulation& sim, vector<observer_binding>& bindings) noexcept
{
    bool valid = true;
    for (const auto& m : sim.models) if (m.type == dynamics_type::state_observer) {
        // Identity is exact in the three-real transport. Refuse exhaustion.
        if (static_cast<u64>(sim.models.get_id(m)) > 9007199254740991ULL)
            return make_error(simulation_errc::state_observer_source_error);
        if (bindings.empty() and not bindings.resize(sim.models.capacity(), observer_binding{}))
            return make_error(simulation_errc::memory_error);
    }
    auto binding = [&](const model& m) -> observer_binding& { return bindings[get_index(sim.models.get_id(m))]; };

    // Index the normal source edges before validating the reserved request and
    // reply ports. Each pass visits the graph once, regardless of fleet size.
    observer_edges(sim, [&](const model& src, int op, const model& dst, int ip) {
        if (dst.type == dynamics_type::state_observer and ip == 0) {
            auto& row = binding(dst);
            valid = valid and not is_defined(row.source) and observer_qss(src) and op == 0;
            row.source = sim.models.get_id(src);
        }
    });
    observer_edges(sim, [&](const model& src, int op, const model& dst, int ip) {
        if (not valid) return;
        const bool sends_request = src.type == dynamics_type::state_observer and op == 2;
        const bool receives_request = observer_qss(dst) and ip == 2;
        if (sends_request != receives_request) { valid = false; return; }
        if (sends_request) {
            auto& row = binding(src);
            valid = not row.request and row.source == sim.models.get_id(dst);
            row.request = true;
        }
        const bool sends_reply = observer_qss(src) and op == 1;
        const bool receives_reply = dst.type == dynamics_type::state_observer and ip == 3;
        if (sends_reply != receives_reply) { valid = false; return; }
        if (sends_reply) {
            auto& row = binding(dst);
            valid = valid and not row.reply and row.source == sim.models.get_id(src);
            row.reply = true;
        }
    });
    if (not valid) return make_error(simulation_errc::state_observer_source_error);
    return success();
}

status wire_observer_couplings(simulation& sim, const vector<observer_binding>& bindings) noexcept
{
    for (auto& m : sim.models) if (m.type == dynamics_type::state_observer) {
        const auto& row = bindings[get_index(sim.models.get_id(m))];
        if (not is_defined(row.source)) continue;
        auto& qss = sim.models.get(row.source);
        if (not row.request) irt_check(sim.connect(m, 2, qss, 2));
        if (not row.reply) irt_check(sim.connect(qss, 1, m, 3));
    }
    return success();
}
}

status validate_structure(const simulation& sim) noexcept
{
    vector<observer_binding> bindings;
    irt_check(inspect_observer_couplings(sim, bindings));
    for (const auto& resource : sim.sims) irt_check(validate_structure(resource.sim));
    return success();
}

status materialize_observer_couplings(simulation& sim) noexcept
{
    vector<observer_binding> bindings;
    irt_check(inspect_observer_couplings(sim, bindings));
    for (const auto& resource : sim.sims) irt_check(validate_structure(resource.sim));
    irt_check(wire_observer_couplings(sim, bindings));
    for (auto& resource : sim.sims) irt_check(materialize_observer_couplings(resource.sim));
    return success();
}
