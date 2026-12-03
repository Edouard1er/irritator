import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.argv[2]);
const corePath = resolve(root, 'lib/include/irritator/core.hpp');
const runnerPath = resolve(root, 'web/engine/runner/graph6d.cpp');
const read = path => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const replace = (data, old, next) => {
    assert.equal(data.split(old).length, 2, old);
    return data.replace(old, () => next);
};
let core = read(corePath);
const firstInclude = core.indexOf('#include');
core = core.slice(0, firstInclude) + '#include <cstdio>\n#include <cstdlib>\n' + core.slice(firstInclude);
const start = core.indexOf('struct abstract_integrator<3> {');
const end = core.indexOf('using qss1_integrator', start);
let qss = core.slice(start, end);
const schedule = '    time next_event_time';
qss = replace(qss, schedule, `    inline static unsigned trace_remaining = 0;
    inline static bool trace_event = false;

${schedule}`);
const branch = '            if ((std::abs(X - q)) > dQ)';
const legacy = `            if (trace_event)
                std::fprintf(stderr, "R %a %a %a %a %a %a %a %a %a %a\\n",
                    legacy_sigma, sigma, X, q, u, mu, pu, mq, pq, dQ);
`;
qss = replace(qss, branch, `${legacy}\n${branch}`);
const marker = qss.includes('            if (monotone) {') ? '            if (monotone) {' : legacy;
qss = replace(qss, marker, `            const auto legacy_sigma = sigma;\n${marker}`);
core = core.slice(0, start) + qss + core.slice(end);
const signature = 'status simulation::make_transition(model& mdl, Dynamics& dyn, time t) noexcept\n{';
core = replace(core, signature, `${signature}
    const bool tracing = qss3_integrator::trace_remaining > 0;
    if (tracing) {
        --qss3_integrator::trace_remaining;
        std::fprintf(stderr, "T %a %llu %d %a %a\\n", t,
                     static_cast<unsigned long long>(ordinal(models.get_id(mdl))),
                     static_cast<int>(mdl.type), mdl.tl, mdl.tn);
        if constexpr (std::is_same_v<Dynamics, qss3_integrator>) {
            qss3_integrator::trace_event = true;
            const bool input = !get_message(*this, dyn.x[0]).empty() ||
                               !get_message(*this, dyn.x[1]).empty();
            std::fprintf(stderr, "B %s %a %a %a %a %a %a %a %a %a %a %a\\n",
                t == dyn.physical_deadline ? (input ? "confluent" : "internal") :
                (input ? "external" : "control"), dyn.X, dyn.q, dyn.u, dyn.mu,
                dyn.pu, dyn.mq, dyn.pq, dyn.dQ, dyn.sigma, dyn.physical_origin, dyn.physical_deadline);
            for (int port = 0; port < 3; ++port)
                for (const auto& msg : get_message(*this, dyn.x[port]))
                    std::fprintf(stderr, "M %d %a %a %a\\n", port, msg[0], msg[1], msg[2]);
        }
    }
`);
const transition = '        irt_check(dyn.transition(*this, t, t - mdl.tl, mdl.tn - t));';
core = replace(core, transition, `${transition}
    if constexpr (std::is_same_v<Dynamics, qss3_integrator>) {
        if (tracing) {
            qss3_integrator::trace_event = false;
            std::fprintf(stderr, "A %a %a %a %a %a %a %a %a %a %a %a\\n",
                dyn.X, dyn.q, dyn.u, dyn.mu, dyn.pu, dyn.mq, dyn.pq, dyn.dQ,
                dyn.sigma, dyn.physical_origin, dyn.physical_deadline);
        }
    }`);
writeFileSync(corePath, core);

const runner = read(runnerPath);
const site = '    sink.bind(group);';
writeFileSync(runnerPath, replace(runner, site, `${site}
    if (const char* count = std::getenv("QSS7_TRACE_TRANSITIONS")) {
        irt::qss3_integrator::trace_remaining = std::strtoul(count, nullptr, 10);
        for (const auto& node : project.tree_nodes) {
            const auto tree = project.tree_nodes.get_id(node);
            for (const auto& mdl : project.sim.models) {
                const auto id = project.sim.models.get_id(mdl);
                const auto path = project.build_unique_id_path(tree, id);
                if (path.empty())
                    continue;
                std::fprintf(stderr, "P %llu", static_cast<unsigned long long>(irt::ordinal(id)));
                for (const auto& element : path)
                    std::fprintf(stderr, "/%.*s", static_cast<int>(element.sv().size()), element.sv().data());
                std::fprintf(stderr, "\\n");
            }
        }
    }`));
