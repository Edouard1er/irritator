// Prepare an experimental shadow header. Never point the output at lib/.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [output] = process.argv.slice(2);
assert(output && resolve(output).toLowerCase().startsWith(resolve('build-graphe-6d-obs').toLowerCase() + (process.platform === 'win32' ? '\\' : '/')),
  'Usage: node propose.mjs build-graphe-6d-obs/<shadow source>/lib/include/irritator/core.hpp');
const original = readFileSync('lib/include/irritator/core.hpp', 'utf8');
let header = original.replace(/\r\n/g, '\n');

function changeAtom(name, transform) {
  const begin = header.indexOf('struct ' + name + ' {');
  assert(begin >= 0, name);
  const start = header.indexOf('    raw_sample observation(', begin);
  const end = header.indexOf('\n};', start);
  const before = header.slice(start, end);
  const after = transform(before);
  assert(start > begin && end > start && before !== after, name);
  header = header.slice(0, start) + after + header.slice(end);
}

changeAtom('abstract_division', () => `    raw_sample observation(time t, time e) const noexcept
    {
        const real a0 = values[0];
        const real b0 = values[1];
        if (is_zero(b0))
            return { t, std::numeric_limits<real>::infinity() };

        if constexpr (QssLevel == 1) {
            return { t, a0 / b0 };
        } else {
            // Recenter the same truncated quotient that lambda transmits.
            const real a1 = values[2];
            const real b1 = values[3];
            const real c0 = one / b0;
            const real c1 = -b1 / (b0 * b0);
            const real z0 = a0 * c0;
            const real z1 = a1 * c0 + a0 * c1;
            if constexpr (QssLevel == 2) {
                return qss_observation(z0, z1, zero, t, e);
            } else {
                const real a2 = values[4];
                const real b2 = values[5];
                const real c2 = b1 * b1 / (b0 * b0 * b0) - b2 / (b0 * b0);
                const real z2 = a0 * c2 + a1 * c1 + a2 * c0;
                return qss_observation(z0, z1, two * z2, t, e);
            }
        }
    }`);

changeAtom('abstract_sum', before => before
  .replace('if constexpr (QssLevel >= 2)', 'if constexpr (QssLevel == 2)')
  .replace('if constexpr (QssLevel >= 3)', 'if constexpr (QssLevel == 3)')
  .replace('qss_observation(value_0, value_1, t, e)', 'qss_observation(value_0, value_1, zero, t, e)')
  .replace('qss_observation(value_0, value_1, value_2, t, e)', 'qss_observation(value_0, value_1, two * value_2, t, e)'));

changeAtom('abstract_wsum', before => before
  .replace('qss_observation(value, slope, t, e)', 'qss_observation(value, slope, zero, t, e)')
  .replace('qss_observation(value, slope, derivative, t, e)', 'qss_observation(value, slope, two * derivative, t, e)'));

changeAtom('abstract_multiplier', before => before
  .replace('values[2 + 1] * values[0], t, e)', 'values[2 + 1] * values[0], zero, t, e)')
  .replace(`            return qss_observation(values[0] * values[1],
                                   values[2 + 0] * values[1] +
                                     values[2 + 1] * values[0],
                                   values[0] * values[2 + 2 + 1] +
                                     two * values[2 + 0] * values[2 + 1] +
                                     values[2 + 2 + 0] * values[1],
                                   t, e);`, `            const real quadratic = values[0] * values[5] +
                                   values[2] * values[3] +
                                   values[4] * values[1];
            return qss_observation(values[0] * values[1],
                                   values[2] * values[1] + values[3] * values[0],
                                   two * quadratic, t, e);`));

// gain already doubles the QSS3 coefficient. Its QSS2 observation also
// needs the derivative for the two-sided Hermite interpolator.
changeAtom('abstract_gain', before => before
  .replace('return qss_observation(X, u, t, e);', 'return qss_observation(X, u, zero, t, e);'));

writeFileSync(output, original.includes('\r\n') ? header.replace(/\n/g, '\r\n') : header);
