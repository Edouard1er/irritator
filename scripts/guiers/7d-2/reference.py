"""Continuous fish stock reference independent of the native QSS trajectories."""

from collections import defaultdict

import numpy as np
from scipy.integrate import solve_ivp
from scipy.sparse import bmat, coo_matrix, diags


def operations(request):
    events = []
    for trip in request['trips']:
        day = trip['startDay']
        for stage in trip['stages'][:trip['arrivalStage']]:
            day += stage['waitDay'] if 'waitDay' in stage else stage['lengthM'] / (24000 * trip['speedKmh'])
        events.append((day, trip['net'], trip['operation']))
    return sorted(events)


def analytic(t, initial, capacity, rate, mu):
    net = rate - mu
    t = np.asarray(t)
    integral_factor = t if net == 0 else np.expm1(net * t) / net
    b = rate / capacity
    stock = initial * np.exp(net * t) / (1 + b * initial * integral_factor)
    integral = initial * integral_factor if b == 0 else np.log1p(b * initial * integral_factor) / b
    caught = mu * integral
    return stock, caught


class Reference:
    def __init__(self, ecology):
        self.area, self.initial, self.rate, self.kappa = np.asarray([
            [cell[key] for cell in ecology['cells']]
            for key in ('areaKm2', 'initialBiomassKg', 'growthPerDay', 'capacityDensityKgKm2')
        ])
        n = len(self.area)
        edges = ecology['edges']
        self.a = np.array([edge['from'] for edge in edges], dtype=int)
        self.b = np.array([edge['to'] for edge in edges], dtype=int)
        conductance = np.array([edge['conductance'] for edge in edges])
        rows = np.arange(len(edges))
        self.gradient = coo_matrix((np.r_[conductance, -conductance],
                                    (np.r_[rows, rows], np.r_[self.a, self.b])), shape=(len(edges), n)).tocsc()
        incidence = coo_matrix((np.r_[-1 / self.area[self.a], 1 / self.area[self.b]],
                                (np.r_[self.a, self.b], np.r_[rows, rows])), shape=(n, len(edges))).tocsc()
        self.diffusion = incidence @ self.gradient
        shares = ecology['shares']
        self.cell = np.array([share['cell'] for share in shares], dtype=int)
        self.net = np.array([share['net'] for share in shares], dtype=int)
        self.length = np.array([share['lengthKm'] for share in shares])
        self.beta = np.array([share['beta'] for share in shares])

    def run(self, dates, events, net_count, rtol, atol, *, dense_segments=None, method='BDF'):
        n, s, e = len(self.area), len(self.net), len(self.a)
        state = np.r_[self.initial / self.area, np.zeros(n + s + e)]
        rows = np.zeros((len(dates), len(state)))
        effort = np.zeros((len(dates), s))
        active = np.zeros(net_count, dtype=bool)
        changes = defaultdict(list)
        for day, net, port in events:
            if port != 1:
                changes[day].append((net, port == 0))
        bounds = sorted({dates[0], dates[-1], *changes})
        for start, stop in zip(bounds, bounds[1:]):
            for net, is_active in changes[start]:
                active[net] = is_active
            length = self.length * active[self.net]
            intensity = length * self.beta
            harvest = np.bincount(self.cell, weights=intensity, minlength=n) / self.area
            linear = self.diffusion - diags(harvest)
            portions = coo_matrix((intensity, (np.arange(s), self.cell)), shape=(s, n)).tocsc()
            tail = coo_matrix((2 * n + s + e, n + s + e)).tocsc()

            def rhs(_time, y):
                rho = y[:n]
                production = self.rate * rho * (1 - rho / self.kappa)
                return np.r_[linear @ rho + production, production, portions @ rho, self.gradient @ rho]

            def jac(_time, y):
                reaction = diags(self.rate * (1 - 2 * y[:n] / self.kappa))
                return bmat([[linear + reaction, tail[:n]], [reaction, tail[n:2*n]],
                             [portions, tail[2*n:2*n+s]], [self.gradient, tail[2*n+s:]]], format='csc')

            mask = (start <= dates) & (dates < stop)
            grid = np.r_[dates[mask], stop]
            result = solve_ivp(rhs, (start, stop), state, method=method, t_eval=grid, jac=jac,
                               rtol=rtol, atol=atol, dense_output=dense_segments is not None)
            if not result.success:
                raise RuntimeError(result.message)
            if dense_segments is not None:
                dense_segments.append(result.sol)
            rows[mask] = result.y.T[:-1]
            effort[mask] = length
            state = result.y[:, -1]
        for net, is_active in changes[dates[-1]]:
            active[net] = is_active
        rows[-1] = state
        effort[-1] = self.length * active[self.net]
        rho = rows[:, :n]
        return dict(density=rho, stock=rho * self.area, production=rows[:, n:2*n] * self.area,
                    captures=rows[:, 2*n:2*n+s], edge_integrals=rows[:, 2*n+s:], effort=effort,
                    capture_rate=effort * self.beta * rho[:, self.cell], flux=(self.gradient @ rho.T).T)
