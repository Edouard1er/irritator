import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const [input, output] = process.argv.slice(2);
let header = readFileSync(input, 'utf8').replace(/\r\n/g, '\n');
const include = header.indexOf('#include');
header = header.slice(0, include) + '#include <chrono>\n#include <cstdio>\n' + header.slice(include);
const begin = header.indexOf('template<>\nstruct abstract_integrator<3> {');
const end = header.indexOf('using qss1_integrator', begin);
assert(begin > 0 && end > begin);
const stats = `struct qss7_profile_data {
    unsigned long long historical{}, cubic{}, robust{}, searches{}, replaced{}, restored{}, diagnostics{}, scaled{};
    unsigned long long legacy_ns{}, robust_ns{}, verification_ns{}, legacy_samples{}, robust_samples{}, verification_samples{};
    ~qss7_profile_data()
    {
        std::fprintf(stderr, "QSS7 profile %llu %llu %llu %llu %llu %llu %llu %llu %llu %llu %llu %llu %llu %llu\\n",
            historical, cubic, robust, searches, replaced, restored, diagnostics, scaled,
            legacy_samples, legacy_ns, robust_samples, robust_ns, verification_samples, verification_ns);
    }
};
inline qss7_profile_data qss7_profile;

struct qss7_sample_time {
    using clock = std::chrono::steady_clock;
    unsigned long long &samples, &nanoseconds;
    bool sampled;
    clock::time_point start;
    qss7_sample_time(unsigned long long call, unsigned long long& count, unsigned long long& elapsed)
      : samples(count), nanoseconds(elapsed), sampled(call % 127 == 1),
        start(sampled ? clock::now() : clock::time_point{}) {}
    ~qss7_sample_time()
    {
        if (sampled) {
            ++samples;
            nanoseconds += std::chrono::duration_cast<std::chrono::nanoseconds>(clock::now() - start).count();
        }
    }
};

`;
let qss = header.slice(begin, end);
function replace(from, to, required = false) {
    if (!qss.includes(from)) {
        assert(!required, from);
        return;
    }
    assert.equal(qss.split(from).length, 2, from);
    qss = qss.replace(from, () => to);
}
const reset = '            sigma  = time_domain<time>::infinity;';
replace(reset, reset + '\n            ++qss7_profile.historical;', true);
const p2 = '                if (!(sigma > zero && std::isfinite(sigma))) {';
const startTimer = qss.includes(p2) ? '                const auto raw_b = b;' : '            if (not is_zero(pu)) {';
replace(startTimer, startTimer + `
                ++qss7_profile.cubic;
                {
                qss7_sample_time elapsed(qss7_profile.cubic, qss7_profile.legacy_samples, qss7_profile.legacy_ns);`, true);
const quadratic = '            } else {\n                auto s = zero;';
if (qss.includes(p2))
    replace(p2, `                }\n                qss7_sample_time decision(qss7_profile.cubic, qss7_profile.verification_samples, qss7_profile.verification_ns);\n${p2}`, true);
else
    replace(quadratic, '                }\n' + quadratic, true);
const p1 = '            if (monotone) {';
replace(p1, `            qss7_sample_time decision(qss7_profile.cubic, qss7_profile.verification_samples, qss7_profile.verification_ns);\n${p1}`);
const solve = '            constexpr auto infinity = time_domain<time>::infinity;';
replace(solve, `            ++qss7_profile.robust;
            qss7_sample_time elapsed(qss7_profile.robust, qss7_profile.robust_samples, qss7_profile.robust_ns);
${solve}`);
const search = '            const auto at_smallest = residual(smallest);';
replace(search, '            ++qss7_profile.searches;\n' + search);
qss = qss.replaceAll('sigma = crossing.duration;', `if (sigma != crossing.duration) {
                            if (sigma > zero && std::isfinite(sigma)) ++qss7_profile.replaced;
                            else ++qss7_profile.restored;
                        }
                        sigma = crossing.duration;`);
qss = qss.replace(/return make_error\(simulation_errc::(qss3_[a-z_]+)\);/g,
    '{ ++qss7_profile.diagnostics; return make_error(simulation_errc::$1); }');
replace('        return term::total({ term::product(x, s, 0)',
    '        ++qss7_profile.scaled;\n        return term::total({ term::product(x, s, 0)');
replace('                q = term::total({ term::product(q, e, 0)',
    '                ++qss7_profile.scaled;\n                q = term::total({ term::product(q, e, 0)');
writeFileSync(output, header.slice(0,begin) + stats + qss + header.slice(end));
