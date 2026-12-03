import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [tree, policy = 't1'] = process.argv.slice(2);
assert(['t1', 'audit'].includes(policy));
const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const replace = (text, from, to) => {
    assert.equal(text.split(from).length, 2, from);
    return text.replace(from, () => to);
};

const coreFile = resolve(tree, 'lib/include/irritator/core.hpp');
const errorFile = resolve(tree, 'lib/include/irritator/error.hpp');
let core = read(coreFile);
const begin = core.indexOf('struct abstract_integrator<3> {');
const end = core.indexOf('using qss1_integrator', begin);
assert(begin >= 0 && end > begin);
let qss = core.slice(begin, end);
let guard = read(new URL('./calendar-admissibility.inc', import.meta.url)).trimEnd();
const external = '    status external(const time e, const message& msg, time date = zero) noexcept';
const externalCheck = `                        const auto deadline = date + crossing.duration;
                        if (!(deadline > date && std::isfinite(deadline)))
                            return make_error(simulation_errc::qss3_crossing_date_error);
                        if (!ordinary_polynomial(crossing.duration, u, mu, pu) &&
                            (!std::isfinite(scaled_value(X, u, mu, pu, crossing.duration)) ||
                             !std::isfinite(scaled_slope(u, mu, pu, crossing.duration)) ||
                             !std::isfinite(scaled_curvature(mu, pu, crossing.duration, false))))
                            return make_error(simulation_errc::qss3_evaluation_range_error);`;
const internalCheck = `            if (!is_zero(pu) && !(std::isfinite(date + next) && date + next > date))
                return make_error(simulation_errc::qss3_crossing_date_error);`;
const checkExternal = `check_temporal_deadline(date, crossing.duration,
                          X, u, mu, pu, q, mq, pq, gap, dQ, direction * raw_a, direction * raw_b)`;
const checkInternal = `check_temporal_deadline(date, next, x_next, u_next,
                          mu_next, pu, x_next, u_next, mu_next / two, dQ, dQ, zero, zero)`;

if (policy === 't1') {
    qss = replace(qss, externalCheck, `                        irt_check(${checkExternal});`);
    qss = replace(qss, '    status internal(time date = zero) noexcept',
        '    status internal(time date = zero, bool publish_next = true) noexcept');
    qss = replace(qss, internalCheck, `            if (publish_next && !is_zero(pu))
                irt_check(${checkInternal});`);
    qss = replace(qss, `        if (t == physical_deadline) {
            irt_check(internal(t));`, `        if (t == physical_deadline) {
            // The external bag selects the actual next deadline.
            irt_check(internal(t, false));`);
} else {
    // Audit the proposed checks while retaining the full T0 behavior.
    guard += `

    void record_temporal(const char* kind, const status& result, long long ns,
                         time date, time duration, real x0, real slope, real curvature, real cubic,
                         real q0, real qs, real qc, real gap, real a, real b) const noexcept
    {
        const auto deadline = date + duration;
        std::fprintf(stderr, "CAL %p %s %d %lld %a %a %a %a %a %a %a %a %a %a %a %a %a %a %a %a\\n",
                     static_cast<const void*>(this), kind, result.has_error() ? result.error().value() : 0,
                     ns, date, duration, deadline, deadline - date,
                     std::nextafter(date, time_domain<time>::infinity) - date,
                     x0, slope, curvature, cubic, q0, qs, qc, gap, dQ, a, b);
    }`;
    const audit = (kind, check, inputs, indent) => [
        'const auto check_start = std::chrono::steady_clock::now();',
        `const auto checked = ${check};`,
        'const auto check_ns = std::chrono::duration_cast<std::chrono::nanoseconds>(',
        '  std::chrono::steady_clock::now() - check_start).count();',
        `record_temporal("${kind}", checked, check_ns, ${inputs});`,
    ].map(line => ' '.repeat(indent) + line).join('\n');
    qss = replace(qss, externalCheck, audit('restored', checkExternal,
        'date, crossing.duration, X, u, mu, pu, q, mq, pq, gap, direction * raw_a, direction * raw_b', 24) +
        '\n' + externalCheck);
    qss = replace(qss, internalCheck, `            if (!is_zero(pu)) {\n` + audit('robust', checkInternal,
        'date, next, x_next, u_next, mu_next, pu, x_next, u_next, mu_next / two, dQ, zero, zero', 16) +
        '\n            }\n' + internalCheck);
    const runnerFile = resolve(tree, 'web/engine/runner/graph-generic.cpp');
    const runner = read(runnerFile);
    const init = '    require_native(project.simulation_init(modeling), "INITIALIZATION_ERROR", "Initialize generated native project");';
    writeFileSync(runnerFile, replace(runner, init, `${init}
    for (const auto& cell : config.populations) {
        const auto [tree, id] = resolve_model(project, cell.id, "B");
        const auto& dyn = irt::get_dyn<irt::qss3_integrator>(project.sim.models.get(id));
        std::fprintf(stderr, "CELL %p %s", static_cast<const void*>(&dyn), cell.id.c_str());
        for (const auto& part : project.build_unique_id_path(tree, id))
            std::fprintf(stderr, "/%.*s", static_cast<int>(part.sv().size()), part.sv().data());
        std::fprintf(stderr, "\\n");
    }`));
}
qss = replace(qss, external, `${guard}\n\n${external}`);
core = core.slice(0, begin) + qss + core.slice(end);
if (policy === 'audit') {
    const include = core.indexOf('#include');
    core = core.slice(0, include) + '#include <chrono>\n#include <cstdio>\n' + core.slice(include);
}
writeFileSync(coreFile, core);
writeFileSync(errorFile, replace(read(errorFile), '    qss3_evaluation_range_error,',
    '    qss3_evaluation_range_error,\n    qss3_calendar_distortion_error,'));
