"""Add the 7D.2-F profile and passive flux trace to isolated 7D.2 sources."""

from pathlib import Path
import sys


BASE = Path(__file__).resolve().parent.parent / '7d-2'
sys.path.insert(0, str(BASE))
from stage import replace


def stage(folder):
    main = (BASE / 'main.cpp').read_text(encoding='utf-8')
    main = replace(main, '    try {', '    const char* profile = "P1-7D.2";\n    try {')
    start = main.index('            !request["profile"].IsString()')
    stop = main.index('        return run_guiers_mobility', start)
    main = main[:start] + '''            !request["profile"].IsString())
            throw std::invalid_argument("Expected an explicit experimental profile");
        const std::string_view requested(request["profile"].GetString(), request["profile"].GetStringLength());
        if (requested == "P1-7D.2-F") profile = "P1-7D.2-F";
        else if (requested != "P1-7D.2") throw std::invalid_argument("Unknown experimental profile");
''' + main[stop:]
    main = replace(main, 'writer.String("P1-7D.2")', 'writer.String(profile)')
    main = replace(main, 'std::cerr << "P1-7D.2 " << code', 'std::cerr << profile << " " << code')
    (folder / 'main.cpp').write_text(main, encoding='utf-8')

    mobility = folder / 'guiers-mobility.cpp'
    source = mobility.read_text(encoding='utf-8')
    source = replace(source, 'number(input, "quantumDensity", 0.0005, 0.0005)', '''[&] {
        const double quantum = std::string_view(request["profile"].GetString()) == "P1-7D.2-F"
            ? 0.00025 : 0.0005;
        return number(input, "quantumDensity", quantum, quantum);
    }()''')
    source = replace(source, '    const auto& cells = field(input, "cells");', '''    const auto flux = request.FindMember("traceFluxEdge");
    if (flux != request.MemberEnd()) {
        if (!flux->value.IsUint() || !config.audit)
            throw std::invalid_argument("Flux trace requires an audited graph and an unsigned edge index");
        config.flux_edge = flux->value.GetUint();
    }
    const auto& cells = field(input, "cells");''')
    source = replace(source, 'writer.String("P1-7D.2")', 'writer.String(request["profile"].GetString())')
    mobility.write_text(source, encoding='utf-8')

    coupled = folder / 'guiers-coupled.hpp'
    source = coupled.read_text(encoding='utf-8')
    for old, new in (
        ('    bool audit = true, detail = false;', '    bool audit = true, detail = false;\n'
         '    std::optional<unsigned> flux_edge;'),
        ('    model_id flux;', '    model_id flux, gradient, reverse;'),
        ('            m_cells[input.from].incoming.push_back(gain(flux, -1.));\n            m_edges.push_back({flux});',
         '            const auto reverse = gain(flux, -1.);\n            m_cells[input.from].incoming.push_back(reverse);\n'
         '            m_edges.push_back({flux, gradient, reverse});'),
        ('        start_reaction();', '        start_reaction();\n        start_flux_trace();'),
        ('        observe_reaction(date);', '        observe_reaction(date);\n        observe_flux_trace(date);'),
        (' + supplemental_values() >', ' + supplemental_values() + flux_trace_values() >'),
        ('        m_dates.push_back(date);', '        sample_flux_trace(date);\n        m_dates.push_back(date);'),
        ('        write_reaction_diagnostics(writer);', '        write_reaction_diagnostics(writer);\n'
         '        write_flux_trace(writer);'),
        ('#include "graph-extension.inc"', '#include "graph-extension.inc"\n#include "flux-trace.inc"'),
    ):
        source = replace(source, old, new)
    # The older finish check is defined inside the reaction include. A sample
    # at the horizon already applies the combined budget, including the trace.
    coupled.write_text(source, encoding='utf-8')


if __name__ == '__main__':
    stage(Path(sys.argv[1]))
