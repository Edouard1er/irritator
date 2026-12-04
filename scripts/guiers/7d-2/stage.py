"""Compose the 8C.2 mobility and recovery runner in the isolated P1 build tree."""

import hashlib
import json
from pathlib import Path
import sys


def replace(source, original, updated):
    if source.count(original) != 1:
        raise ValueError(f'Expected exactly one insertion point: {original}')
    return source.replace(original, updated, 1)


def reaction_wiring(manifest):
    """Use the actual atomic types, ports and coefficients of the qualified Cell.irt."""
    cell = json.loads(manifest.read_text(encoding='utf-8'))
    children = {entry['id']: entry for entry in cell['children']}
    links = [link for link in cell['connections'] if link['type'] == 'internal']
    growth, = (identifier for identifier, child in children.items() if child['name'] == 'growth')
    inputs = {'B': 'target.stock', 'A': 'input.area', 'r': 'input.growth', 'kappa': 'input.kappa'}
    assert any(children[link['destination']]['name'] == 'derivative' and link['source'] == growth
               and link['port-source'] == link['port-destination'] == 0 for link in links)
    model_names = {}
    statements = []

    def visit(identifier):
        if identifier in model_names:
            return model_names[identifier]
        child = children[identifier]
        name, kind = child['name'], child['type']
        if name == 'B':
            assert kind == 'qss3_integrator'
            model_names[identifier] = inputs[name]
            return inputs[name]
        model_names[identifier] = name
        statements.append(f'const auto {name} = alloc<irt::{kind}>();')
        if kind == 'constant':
            statements.append(f'm_sim.parameters[{name}].set_constant({inputs[name]}, 0.);')
        elif kind == 'qss3_wsum_2':
            coeff = child['dynamics']
            statements.append(f'm_sim.parameters[{name}].set_wsum2({coeff["coeff-0"]}, {coeff["coeff-1"]});')
        elif kind not in {'qss3_division', 'qss3_square', 'qss3_multiplier'}:
            raise ValueError(f'Unexpected Cell reaction operator {kind}')
        for link in links:
            if link['destination'] == identifier:
                source = visit(link['source'])
                statements.append(f'connect({source}, {name}, {link["port-destination"]}, {link["port-source"]});')
        return name

    statements.append(f'return {visit(growth)};')
    return '\n'.join(statements) + '\n'


def trace_source(source):
    start = source.index('using guiers_coupled::polynomial;')
    stop = source.index('void samples(json_writer&', start)
    return 'namespace rdh_trace {\nusing graph_native::run_error;\n' + source[start:stop] + '}\n'


def mobility_source(source):
    edits = [
        ('#include "guiers-coupled.hpp"', '#include <bit>\n#include <iomanip>\n#include "guiers-coupled.hpp"\n'
         '#include "output-writer.hpp"\n'
         '#ifdef _WIN32\n#define NOMINMAX\n#include <windows.h>\n#include <psapi.h>\n#endif'),
        ('number(input, "quantumDensity", 0.001, 0.1)', 'number(input, "quantumDensity", 0.0005, 0.0005)'),
        ('const auto& cells = field(input, "cells");', '''const auto mode = request.FindMember("audit");
    if (mode != request.MemberEnd() && !mode->value.IsBool())
        throw std::invalid_argument("Invalid audit switch");
    config.audit = mode == request.MemberEnd() || mode->value.GetBool();
    const auto detail = request.FindMember("decomposeReaction");
    if (detail != request.MemberEnd() && !detail->value.IsBool())
        throw std::invalid_argument("Invalid decomposition switch");
    config.detail = detail != request.MemberEnd() && detail->value.GetBool();
    const auto& cells = field(input, "cells");
    if (config.detail && (!config.audit || !cells.IsArray() || cells.Size() > 4))
        throw std::invalid_argument("Detailed reaction requires an audited graph of at most four cells");'''),
        ('4 + 6 * cells.Size() + edges.Size()',
         '5 + (7 + config.audit + 2 * config.detail) * cells.Size() + 2 * edges.Size()'),
        ('number(cell, "initialBiomassKg", 0., 1e9)});', '''number(cell, "initialBiomassKg", 0., 1e9),
                                number(cell, "growthPerDay", 0., 10.),
                                number(cell, "capacityDensityKgKm2", 0.01, 1e5)});'''),
        ('    irt::simulation_reserve_definition reserve;', '''    const auto build_started = clock_type::now();
    const bool lake_reference = end == 100. && config.cells.size() == 449 && config.edges.size() == 679 &&
                                config.shares.empty() && config.step == 1. && fleet.empty();
    const auto step_limit = lake_reference ? 1'000'000u : 500'000u;
    irt::simulation_reserve_definition reserve;'''),
        ('    unsigned same_date_steps = 0;', '''    unsigned same_date_steps = 0, maximum_same_date_steps = 0;
    const auto execution_started = clock_type::now();
    const auto build_ms = milliseconds(execution_started - build_started);'''),
        ('''            previous_date = date;
            if (ecology->steps >= 500'000 || same_date_steps > 2'000)
                throw run_error("COMPUTATION_LIMIT", "Coupled scheduler budget exceeded at day " + std::to_string(date));''', '''            if (!std::isfinite(date) || date < previous_date)
                throw run_error("EXECUTION_ERROR", "Invalid physical date");
            previous_date = date;
            maximum_same_date_steps = std::max(maximum_same_date_steps, same_date_steps);
            if (ecology->steps >= step_limit || same_date_steps > 2'000) {
                std::ostringstream details;
                details << std::setprecision(17) << "Coupled scheduler budget exceeded at day " << date
                        << ", last model date " << sim.current_time() << ", steps " << ecology->steps;
                throw run_error("COMPUTATION_LIMIT", details.str());
            }'''),
        ('    rapidjson::StringBuffer output;', '''    const auto serialize_started = clock_type::now();
    rapidjson::StringBuffer output;'''),
        ('rapidjson::Writer<rapidjson::StringBuffer> writer(output);', 'bounded_writer writer(output);'),
        ('    writer.Key("schemaVersion"); writer.Uint(1);', '''    writer.Key("schemaVersion"); writer.Uint(1);
    writer.Key("profile"); writer.String("P1-7D.2");
    writer.Key("engineArchiveSha256"); writer.String(QUALIFICATION_ENGINE_SHA256);
    writer.Key("quantumDensity"); writer.Double(config.quantum);
    writer.Key("buildMs"); writer.Double(build_ms);
    writer.Key("executionMs"); writer.Double(milliseconds(serialize_started - execution_started));
    writer.Key("maximumMicrostepsAtDate"); writer.Uint(maximum_same_date_steps);
    writer.Key("stepLimit"); writer.Uint(step_limit);'''),
        ('''    writer.EndObject();
    std::cout << output.GetString()''', '''    writer.Key("serializationMs"); writer.Double(milliseconds(clock_type::now() - serialize_started));
#ifdef _WIN32
    PROCESS_MEMORY_COUNTERS memory{};
    if (GetProcessMemoryInfo(GetCurrentProcess(), &memory, sizeof(memory))) {
        writer.Key("peakWorkingSetBytes"); writer.Uint64(memory.PeakWorkingSetSize);
    }
#endif
    writer.EndObject();
    if (output.GetSize() + 1 > 24 * 1024 * 1024)
        throw run_error("OUTPUT_LIMIT", "Experimental response exceeds 24 MiB");
    std::cout << output.GetString()'''),
    ]
    for original, updated in edits:
        source = replace(source, original, updated)
    return source


def coupled_source(source):
    edits = [
        ('struct cell_input { double area, initial; };',
         'struct cell_input { double area, initial, growth, kappa; };'),
        ('    std::optional<recovery_configuration> recovery;',
         '    std::optional<recovery_configuration> recovery;\n    bool audit = true, detail = false;'),
        ('3 * cells.size()', '13 * cells.size()'),
        ('model_id stock, density, effort{}, harvest{};', 'model_id stock, density, effort{}, harvest{}, growth{};'),
        ('class graph {', '}\n#include "trace.inc"\nnamespace guiers_coupled {\n\nclass graph {'),
        ('        for (auto& target : m_cells) {\n            const auto diffusion = sum(target.incoming);', '''        for (std::size_t i = 0; i < m_cells.size(); ++i) {
            auto& target = m_cells[i];
            const auto& input = config.cells[i];
            auto diffusion = sum(target.incoming);
            if (input.growth != 0.) {
                target.growth = add_growth(target, input);
                const auto derivative = alloc<irt::qss3_sum_2>();
                connect(target.growth, derivative, 0);
                if (irt::is_defined(diffusion)) connect(diffusion, derivative, 1);
                diffusion = derivative;
            }'''),
        ('        if (m_recovery) m_recovery->start();',
         '        if (m_recovery) m_recovery->start();\n        start_reaction();'),
        ('        if (m_recovery) m_recovery->step();',
         '        observe_reaction(date);\n        if (m_recovery) m_recovery->step();'),
        ('        if (m_recovery) m_recovery->operation(net, port, day);', '''        m_activity_day = day;
        if (m_recovery) {
            if (port != 0 && day != m_last_recovery) observe_before_recovery(day);
            m_recovery->operation(net, port, day);
        }'''),
        ('    void finish() const\n    {', '    void finish()\n    {\n        finish_reaction();'),
        ('4 + 6 * m_cells.size() + m_edges.size()', 'frame_width()'),
        ('        m_dates.push_back(date);', '''        for (const auto& [id, check] : m_checked) validate_segment(check, date);
        m_dates.push_back(date);'''),
        ("(m_dates.size() + 1) * columns > 1'000'000", "(m_dates.size() + 1) * columns + supplemental_values() > 1'000'000"),
        ('double mass = 0., caught = 0., initial = 0.;', 'double mass = 0., caught = 0., initial = 0., production = 0.;'),
        ('            diffusion[input.from] -= integral;',
         '            append(m_flux_integrals, integral);\n            diffusion[input.from] -= integral;'),
        ('            const auto residual = stock + captures[i] - diffusion[i] - m_config.cells[i].initial;', '''            const auto reaction = m_reaction[i].reaction.cumulative.integrated(date);
            append(m_production, reaction);
            if (m_config.audit)
                append(m_consumed, m_reaction[i].integrated_derivative(date));
            if (m_config.detail)
                append(m_reaction_comparison, m_reaction[i].quantized_reaction->integrated(date),
                       m_reaction[i].continuous_reaction->integrated(date));
            production += reaction;
            const auto residual = stock + captures[i] - diffusion[i] - reaction - m_config.cells[i].initial;'''),
        ('        append(m_mass, mass, caught, mass + caught - initial);', '''        append(m_mass, mass, caught, mass + caught - production - initial);
        append(m_total_production, production);
        if (date == m_activity_day)
            append(m_activity_publications, date, double(m_publications_today));'''),
        ('m_recovery->sample(date, net_captures, mass, caught, initial);',
         'm_recovery->sample(date, net_captures, mass, caught, initial, production);'),
        ('        values("flux", m_flux);', '''        values("flux", m_flux);
        values("edgeIntegralsKg", m_flux_integrals);
        values("productionKg", m_production);
        values("productionTotalKg", m_total_production);
        values("beforeRecovery", m_before_recovery);
        values("activityPublications", m_activity_publications);
        if (m_config.audit) values("integralOfConsumedDerivativeKg", m_consumed);
        if (m_config.detail) values("independentReactionIntegralsKg", m_reaction_comparison);
        write_reaction_diagnostics(writer);'''),
        ('private:\n    struct checked_segment', 'private:\n#include "graph-extension.inc"\n\n    struct checked_segment'),
    ]
    for original, updated in edits:
        source = replace(source, original, updated)
    return source


def recovery_source(source):
    source = replace(source, 'double caught, double initial)', 'double caught, double initial, double production)')
    source = replace(source, 'free + retained + recovered - initial', 'free + retained + recovered - production - initial')
    return replace(source, '    template<class Writer>\n    void write', '''    std::array<double, 2> before(double caught) const
    {
        double posted = 0., recovered = 0.;
        for (const auto& net : m_nets) posted += balance(net.debits);
        for (const auto id : m_boats) recovered += balance(id);
        return {caught - posted, recovered};
    }

    template<class Writer>
    void write''')


def stage(root, folder):
    folder.mkdir(parents=True, exist_ok=True)
    runner = root / 'web/engine/runner'
    manifest = runner / 'graph6d/graph-6d-gain-observation/components/graph-6d-gain-observation/Cell.irt'
    traces = root / 'scripts/guiers/7d-1/main.cpp'
    editions = {
        'guiers-mobility.cpp': (runner / 'guiers-mobility.cpp', mobility_source),
        'guiers-coupled.hpp': (runner / 'guiers-coupled.hpp', coupled_source),
        'guiers-recovery.hpp': (runner / 'guiers-recovery.hpp', recovery_source),
        'trace.inc': (traces, trace_source),
    }
    hashes = {}
    for name, (source, transform) in editions.items():
        (folder / name).write_text(transform(source.read_text(encoding='utf-8')), encoding='utf-8')
        hashes[source.relative_to(root).as_posix()] = hashlib.sha256(source.read_bytes()).hexdigest()
    (folder / 'reaction-wiring.inc').write_text(reaction_wiring(manifest), encoding='utf-8')
    hashes[manifest.relative_to(root).as_posix()] = hashlib.sha256(manifest.read_bytes()).hexdigest()
    (folder / 'source-fingerprints.json').write_text(json.dumps(hashes, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    stage(*(Path(path).resolve() for path in sys.argv[1:]))
