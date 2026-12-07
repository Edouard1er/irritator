"""Compare a retained native trajectory to a sparse implicit independent oracle."""

import argparse
from collections import defaultdict
from importlib import import_module
import json
from math import ceil, sqrt
from pathlib import Path
from time import perf_counter

import numpy as np

legacy = import_module('oracle-11d-1')
laplacian = import_module('qualifier-lac-11h').laplacian
GAMMA = 1 - 1 / sqrt(2)


def solve(apply, diagonal, weight, rhs, initial):
    """Preconditioned CG in area-symmetrized coordinates, checked in density."""
    value = initial.copy()
    residual = rhs - apply(value)
    normalized = residual / diagonal
    direction = normalized.copy()
    norm = residual @ normalized
    for _ in range(len(rhs) + 1):
        if np.max(np.abs(residual / weight)) <= 5e-12:
            return value
        applied = apply(direction)
        step = norm / (direction @ applied)
        value += step * direction
        residual -= step * applied
        normalized = residual / diagonal
        next_norm = residual @ normalized
        direction = normalized + (next_norm / norm) * direction
        norm = next_norm
    raise ValueError('Independent CG solve did not reach its density residual tolerance')


def integrate(ecology, dates, events, net_count, max_step):
    area, initial, rate, capacity = np.asarray([
        [c['areaKm2'], c['initialBiomassKg'], c.get('growthPerDay', 0), c.get('capacityDensityKgKm2', 100)]
        for c in ecology['cells']]).T
    a, b = (np.asarray([edge[key] for edge in ecology['edges']], dtype=int) for key in ('from', 'to'))
    conductance = np.asarray([edge['conductance'] for edge in ecology['edges']])
    net, cell = (np.asarray([share[key] for share in ecology['shares']], dtype=int) for key in ('net', 'cell'))
    intensity = np.asarray([share['beta'] * share['lengthKm'] for share in ecology['shares']])
    diffusion, diagonal, weight = laplacian(area, a, b, conductance)
    state = initial / weight
    production = np.zeros(len(area))
    exposure = np.zeros(len(area))
    active = np.zeros(net_count, dtype=bool)
    changes = defaultdict(list)
    for day, index, port in events:
        if port != 1:
            changes[day].append((index, port == 0))

    trajectory = np.empty((len(dates), 3, len(area)))
    previous = 0.
    for frame, day in enumerate(dates):
        for index, opened in changes[previous]:
            active[index] = opened
        pressure = legacy.pressure_at(ecology, previous)
        harvest = pressure * np.bincount(cell, weights=active[net] * intensity, minlength=len(area)) / area
        if day > previous:
            count = ceil((day - previous) / max_step)
            h = (day - previous) / count
            alpha = GAMMA * h
            preconditioner = 1 + alpha * (diagonal + harvest)
            growth = np.expm1(rate * h / 2)

            def apply(value):
                return value + alpha * (diffusion(value) + harvest * value)

            def half_growth(value):
                # Exact logistic flow and integrated production of this split stage.
                updated = value * (1 + growth) / (1 + growth * value / (weight * capacity))
                production[:] += (updated - value) * weight
                return updated

            for _ in range(count):
                state = half_growth(state)
                first = solve(apply, preconditioner, weight, state, state)
                # SDIRK stage 1 gives h*A(first) from its already solved increment.
                rhs = state + ((1 - GAMMA) / GAMMA) * (first - state)
                second = solve(apply, preconditioner, weight, rhs, first)
                exposure += h * pressure * ((1 - GAMMA) * first + GAMMA * second) / weight
                state = half_growth(second)
        trajectory[frame] = (state / weight, production, exposure)
        previous = day
    return trajectory, area, a, b, conductance, net, cell, intensity


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('payload', type=Path)
    parser.add_argument('native', type=Path)
    parser.add_argument('--step-day', type=float, required=True)
    args = parser.parse_args()
    if args.step_day <= 0:
        parser.error('step-day must be positive')
    request = json.loads(args.payload.read_bytes())
    native = json.loads(args.native.read_bytes())
    began = perf_counter()
    errors, failures = legacy.check(request, native, step_factor=args.step_day, integrator=integrate)
    print(json.dumps(dict(input=str(args.payload), native=str(args.native), method='Strang–SDIRK2',
                          stepDay=args.step_day, dates=len(native['coupled']['dates']),
                          seconds=perf_counter()-began, errors=errors, failures=failures)), flush=True)


if __name__ == '__main__':
    main()
