"""Sparse independent diffusion reference on the actual HydroLAKES graph."""

import argparse
import json
import math
from pathlib import Path
from time import perf_counter

import numpy as np

from native_benchmark import run_native


def laplacian(area, from_cell, to_cell, conductance):
    # A^(-1/2) L A^(-1/2) is symmetric positive semidefinite.
    root = np.sqrt(area)
    diag = (np.bincount(from_cell, weights=conductance, minlength=len(area)) +
            np.bincount(to_cell, weights=conductance, minlength=len(area))) / area

    def apply(state):
        density = state / root
        rate = conductance * (density[from_cell] - density[to_cell])
        return (np.bincount(from_cell, weights=rate, minlength=len(area)) -
                np.bincount(to_cell, weights=rate, minlength=len(area))) / root

    return apply, diag, root


def crank_nicolson(state, apply, diagonal, end, steps):
    alpha = end / (2*steps)
    preconditioner = 1 / (1 + alpha*diagonal)
    max_iterations = 0
    # Two implicit Euler half steps replace the first trapezoidal step.
    # They damp short transients that otherwise oscillate under Crank–Nicolson.
    for i in range(steps + 1):
        # Solve for the increment so the residual does not subtract two
        # nearly equal full states in slowly changing cells.
        residual = -alpha*(1 if i < 2 else 2)*apply(state)
        update = np.zeros_like(state)
        preconditioned = residual * preconditioner
        direction = preconditioned.copy()
        product = float(np.sum(residual*preconditioned))
        iterations = 0
        while np.max(np.abs(residual)) > 2e-12:
            applied = direction + alpha*apply(direction)
            length = product / np.sum(direction*applied)
            update += length*direction
            residual -= length*applied
            preconditioned = residual * preconditioner
            next_product = float(np.sum(residual*preconditioned))
            direction = preconditioned + next_product/product*direction
            product = next_product
            iterations += 1
            if iterations > len(state):
                raise ValueError("Independent conjugate-gradient solver did not converge")
        state = state + update
        max_iterations = max(max_iterations, iterations)
    return state, max_iterations


def lake_case(runner, graph, out, end, max_steps):
    cells, edges = graph['cells'], graph['edges']
    area = np.array([cell['areaKm2'] for cell in cells])
    initial = np.array([16 + 3*math.cos(math.pi*(cell['position']['y']-20)/410) for cell in cells])
    a, b = (np.array([edge[key] for edge in edges]) for key in ('from', 'to'))
    conductance = np.array([.05*edge['conductancePerDiffusivity'] for edge in edges])
    apply, diagonal, root = laplacian(area, a, b, conductance)
    centered_initial = root*(initial-16)
    reference_start = perf_counter()
    steps, previous = 8, None
    while True:
        state, iterations = crank_nicolson(centered_initial, apply, diagonal, end, steps)
        density = 16 + state/root
        reference_change = float(np.max(np.abs(density - previous))) if previous is not None else None
        if (reference_change is not None and reference_change <= 1e-5) or steps >= max_steps:
            break
        previous = density
        steps *= 2
    reference_seconds = perf_counter()-reference_start
    exact_flux = conductance*(density[a]-density[b])
    reference_info = dict(referenceSteps=steps, referenceChanges=reference_change, referenceSeconds=reference_seconds,
                          referenceMaxIterations=iterations, referenceMassResidualKg=float(np.sum(area*(density-initial))),
                          numpy=np.__version__)
    for quantum in (.00025, .0000625):
        payload = dict(schemaVersion=1, endDay=end, trips=[], netCount=0, ecology=dict(
            quantumDensity=quantum, sampleStepDay=end, reactionVersion=1, bandDiagnostics=True, shares=[],
            cells=[dict(areaKm2=c['areaKm2'], initialBiomassKg=float(rho)*c['areaKm2'],
                        growthPerDay=0, capacityDensityKgKm2=100) for rho, c in zip(initial, cells)],
            edges=[{"from": e['from'], "to": e['to'], "conductance": float(g)} for e, g in zip(edges, conductance)]))
        encoded = json.dumps(payload, separators=(',', ':')).encode()
        out.with_suffix(f'.q{quantum}.input.json').write_bytes(encoded)
        began = perf_counter()
        code, stdout, stderr, peak = run_native(str(runner), encoded, timeout=180)
        row = dict(mesh=out.name, endDay=end, cells=len(cells), interfaces=len(edges), quantum=quantum, code=code,
                   elapsedSeconds=perf_counter()-began, peakWorkingSetBytes=peak, **reference_info)
        if code:
            row['diagnostic'] = stderr.decode(errors='replace') or stdout.decode(errors='replace')[:3000]
        else:
            result = json.loads(stdout)
            out.with_suffix(f'.q{quantum}.output.json').write_bytes(stdout)
            native = result['coupled']
            final = np.array(native['cells'][-6*len(cells):]).reshape((-1, 6))
            error = final[:, 1] - density
            row.update(maxDensityError=float(np.max(np.abs(error))), rmsDensityError=float(np.sqrt(np.mean(error*error))),
                       areaWeightedRms=float(np.sqrt(np.sum(area*error*error)/np.sum(area))),
                       maxStockError=float(np.max(np.abs(final[:,0]-area*density))),
                       maxFluxError=float(np.max(np.abs(np.array(native['flux'][-len(edges):])-exact_flux))),
                       maxLocalResidual=float(np.max(np.abs(final[:,5]))), finalMassResidualKg=native['mass'][-1],
                       minimumStockKg=native['minimumBiomassKg'], minimumDensityKgKm2=native['minimumDensityKgKm2'],
                       maximumQuantumRatio=native['stockBands']['maximumQuantumRatio'], models=native['models'],
                       connections=native['connections'], physicalSteps=native['physicalSteps'], messages=native['messages'],
                       transitions=native['transitions'], nativeMs=result['nativeMs'], outputBytes=len(stdout))
            row['qualified'] = (reference_change is not None and reference_change <= 1e-5 and
                                row['maxDensityError'] <= .01 and row['rmsDensityError'] <= .003 and
                                row['maxStockError'] <= .01 and row['maxFluxError'] <= .001 and
                                row['minimumStockKg'] >= 0 and row['minimumDensityKgKm2'] >= 0 and
                                row['maximumQuantumRatio'] <= 1 + 1e-6)
        print(json.dumps(row), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runner', type=Path)
    parser.add_argument('references', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('--resolutions', nargs='+', default=['H-500', 'H-250', 'H-100'])
    parser.add_argument('--day', type=float, default=1.)
    parser.add_argument('--reference-steps', type=int, default=128)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for reference in args.resolutions:
        graph = json.loads((args.references / reference / 'graph.json').read_bytes())
        lake_case(args.runner, graph, args.out / reference, args.day, args.reference_steps)


if __name__ == '__main__':
    main()
