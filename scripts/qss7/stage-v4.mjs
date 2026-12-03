import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [tree, evaluation] = process.argv.slice(2);
assert(['e0', 'e3'].includes(evaluation), 'select e0 or e3');
const coreFile = resolve(tree, 'lib/include/irritator/core.hpp');
const errorFile = resolve(tree, 'lib/include/irritator/error.hpp');
const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const replace = (source, before, after) => {
    assert.equal(source.split(before).length, 2, before);
    return source.replace(before, () => after);
};
const core = read(coreFile);
const begin = core.indexOf('struct abstract_integrator<3> {');
const end = core.indexOf('using qss1_integrator', begin);
assert(begin >= 0 && end > begin);
let qss = core.slice(begin, end);
const solver = read(new URL('./monotone-crossing.inc', import.meta.url)).trimEnd()
    .split('\n').map(line => line ? `    ${line}` : '').join('\n');
const evaluationCode = evaluation === 'e3' ? read(new URL('./scaled-polynomial.inc', import.meta.url)).trimEnd() + '\n\n' : '';
qss = replace(qss, '    status external(const time e, const message& msg) noexcept',
    `${solver}\n\n${evaluationCode}    status external(const time e, const message& msg, time date = zero) noexcept`);
const cubic = `            if (not is_zero(pu)) {
                a       = three * a / pu;`;
qss = replace(qss, cubic, `            if (not is_zero(pu)) {
                const auto raw_a = a;
                const auto raw_b = b;
                a       = three * a / pu;`);
const quadratic = `            } else {
                auto s = zero;`;
qss = replace(qss, quadratic, `                if (!(sigma > zero && std::isfinite(sigma))) {
                    static_assert(std::numeric_limits<real>::is_iec559 &&
                                  std::numeric_limits<real>::digits == 53);
                    const auto error = X - q;
                    const auto direction = std::signbit(pu) ? -one : one;
                    const auto gap = dQ - direction * error;
                    if (std::isfinite(pu) && std::isfinite(raw_a) && std::isfinite(raw_b) &&
                        direction * raw_a >= zero && direction * raw_b >= zero &&
                        std::abs(error) < dQ && std::isfinite(gap) && two * (mu / two) == mu) {
                        const auto crossing = monotone_crossing::solve(
                          std::abs(pu), direction * raw_a, direction * raw_b, gap,
                          time_domain<time>::infinity);
                        if (crossing.status != monotone_crossing::outcome::found)
                            return make_error(simulation_errc::qss3_crossing_range_error);
                        const auto deadline = date + crossing.duration;
                        if (!(deadline > date && std::isfinite(deadline)))
                            return make_error(simulation_errc::qss3_crossing_date_error);
${evaluation === 'e3' ? `                        if (!ordinary_polynomial(crossing.duration, u, mu, pu) &&
                            (!std::isfinite(scaled_value(X, u, mu, pu, crossing.duration)) ||
                             !std::isfinite(scaled_slope(u, mu, pu, crossing.duration)) ||
                             !std::isfinite(scaled_curvature(mu, pu, crossing.duration, false))))
                            return make_error(simulation_errc::qss3_evaluation_range_error);
` : ''}                        sigma = crossing.duration;
                    }
                }
${quadratic}`);
qss = replace(qss, '                irt_check(external(zero, get_qss_message<3>(lst_x_dot)));',
    '                irt_check(external(zero, get_qss_message<3>(lst_x_dot), t));');
qss = replace(qss, '            irt_check(external(e, get_qss_message<3>(lst_x_dot)));',
    '            irt_check(external(e, get_qss_message<3>(lst_x_dot), t));');

if (evaluation === 'e3') {
    qss = replace(qss, `        const auto     e_2      = e * e;
        const auto     e_3      = e_2 * e;

        X += u * e + (mu * e_2) / two + (pu * e_3) / three;`,
        `        if (ordinary_polynomial(e, u, mu, pu) ||
            !std::isfinite(e) || !std::isfinite(X) || !std::isfinite(u) ||
            !std::isfinite(mu) || !std::isfinite(pu)) {
            const auto e_2 = e * e;
            const auto e_3 = e_2 * e;
            X += u * e + (mu * e_2) / two + (pu * e_3) / three;
        } else {
            X = scaled_value(X, u, mu, pu, e);`);
    qss = replace(qss, '            X = scaled_value(X, u, mu, pu, e);',
        '            X = scaled_value(X, u, mu, pu, e);\n        }');
    qss = replace(qss, '            q += mq * e + pq * e_2;\n            mq += two * pq * e;',
        `            if (ordinary_polynomial(e, mq, pq, zero) ||
                !std::isfinite(e) || !std::isfinite(q) || !std::isfinite(mq) || !std::isfinite(pq)) {
                const auto e_2 = e * e;
                q += mq * e + pq * e_2;
                mq += two * pq * e;
            } else {
                using term = scaled_term;
                q = term::total({ term::product(q, e, 0), term::product(mq, e, 1),
                                  term::product(pq, e, 2) });
                mq = scaled_curvature(mq, pq, e, false);
            }`);
    qss = replace(qss, `    status internal() noexcept
    {`, `    status internal(time date = zero) noexcept
    {
        if (!ordinary_polynomial(sigma, u, mu, pu) && std::isfinite(sigma) &&
            std::isfinite(X) && std::isfinite(u) && std::isfinite(mu) && std::isfinite(pu)) {
            const auto x_next = scaled_value(X, u, mu, pu, sigma);
            const auto u_next = scaled_slope(u, mu, pu, sigma);
            const auto mu_next = scaled_curvature(mu, pu, sigma, false);
            if (!std::isfinite(x_next) || !std::isfinite(u_next) || !std::isfinite(mu_next))
                return make_error(simulation_errc::qss3_evaluation_range_error);
            const auto next = is_zero(pu) ? time_domain<time>::infinity
                                         : scaled_cubic_duration(dQ, pu);
            if (!is_zero(pu) && !(std::isfinite(date + next) && date + next > date))
                return make_error(simulation_errc::qss3_crossing_date_error);
            X = q = x_next;
            u = mq = u_next;
            mu = mu_next;
            pq = mu / two;
            sigma = next;
            return success();
        }
`);
    qss = qss.replaceAll('irt_check(internal());', 'irt_check(internal(t));');
    qss = replace(qss, `    status physical_output(simulation& sim) const noexcept
    {`, `    status physical_output(simulation& sim) const noexcept
    {
        if (!ordinary_polynomial(sigma, u, mu, pu) && std::isfinite(sigma) &&
            std::isfinite(X) && std::isfinite(u) && std::isfinite(mu) && std::isfinite(pu)) {
            const auto value = scaled_value(X, u, mu, pu, sigma);
            const auto slope = scaled_slope(u, mu, pu, sigma);
            const auto curvature = scaled_curvature(mu, pu, sigma, true);
            if (!std::isfinite(value) || !std::isfinite(slope) || !std::isfinite(curvature))
                return make_error(simulation_errc::qss3_evaluation_range_error);
            return send_message(sim, y[0], value, slope, curvature);
        }
`);
    qss = replace(qss, '        return qss_observation(X, u, mu, pu, t, t - physical_origin);',
        `        const auto s = t - physical_origin;
        if (!ordinary_polynomial(s, u, mu, pu) && std::isfinite(s) &&
            std::isfinite(X) && std::isfinite(u) && std::isfinite(mu) && std::isfinite(pu))
            return { t, scaled_value(X, u, mu, pu, s), scaled_slope(u, mu, pu, s),
                     scaled_curvature(mu, pu, s, false) };
        return qss_observation(X, u, mu, pu, t, s);`);
}
writeFileSync(coreFile, core.slice(0, begin) + qss + core.slice(end));
const errors = read(errorFile);
const endCode = '    simulation_wrapper_trajectory_limit_error,';
writeFileSync(errorFile, replace(errors, endCode, `${endCode}
    qss3_crossing_range_error,
    qss3_crossing_date_error,
    qss3_evaluation_range_error,`));
