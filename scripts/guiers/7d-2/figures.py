"""Trace the reported trajectories, transfers and qualification limits from the raw exports."""

import argparse
import csv
import json
from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use('Agg')
import matplotlib.pyplot as plt


def read(path):
    return json.loads(path.read_bytes())


def series(folder):
    with (folder / 'series.csv').open(encoding='utf-8') as source:
        rows = list(csv.DictReader(source))
    return {key: np.array([float(row[key]) for row in rows]) for key in rows[0]}


def save(fig, output):
    fig.savefig(output, dpi=160, bbox_inches='tight')
    plt.close(fig)


def stocks(folder, output, title):
    frame = series(folder)
    dates = frame['jour']
    native = read(folder / 'native.json')['coupled']
    previous = {row[0]: row for row in np.asarray(native['beforeRecovery']).reshape(-1, 7)}
    visible_dates, inventory = [], []
    for date, retained in zip(dates, frame['retenu_kg']):
        if date in previous:
            visible_dates.append(date)
            inventory.append(previous[date][3])
        visible_dates.append(date)
        inventory.append(retained)
    fig, ax = plt.subplots(2, 2, figsize=(10, 7), layout='constrained')
    fig.suptitle(title)
    ax[0, 0].plot(dates, frame['libre_kg'], label='Biomasse libre', color='#225f75')
    ax[0, 0].set_ylabel('Stock libre (kg)')
    ax[0, 1].plot(dates, frame['production_kg'], color='#417a37')
    ax[0, 1].set_ylabel('Production nette cumulée (kg)')
    ax[1, 0].plot(dates, frame['capture_kg'], label='Captures historiques', color='#333333')
    ax[1, 0].plot(visible_dates, inventory, label='Retenues', color='#227c9d')
    ax[1, 0].step(dates, frame['recupere_kg'], where='post', label='Récupérées', color='#a64123')
    ax[1, 0].legend(fontsize=9)
    ax[1, 0].set_ylabel('Captures et inventaires (kg)')
    ax[1, 1].plot(dates, frame['bilan_kg'] * 1e12, color='#745285', marker='.', markersize=3)
    ax[1, 1].axhline(0, color='#777777', linewidth=.7)
    ax[1, 1].set_ylabel('Résidu des trois stocks (10⁻¹² kg)')
    for axis in ax.flat:
        axis.grid(alpha=.2)
        axis.set_xlabel('Jour')
    save(fig, output)


def geography(folder, layout, output):
    native = read(folder / 'native.json')['coupled']
    cells = read(folder / 'native-request.json')['ecology']['cells']
    layout = {row['id']: row['position'] for row in read(layout)['populations']}
    x, y = zip(*[(layout[row['id']]['x'], layout[row['id']]['y']) for row in cells])
    area = np.asarray([row['areaKm2'] for row in cells])
    density = np.asarray(native['cells'][-6 * len(cells):]).reshape(-1, 6)[:, 0] / area
    production_density = np.asarray(native['productionKg'][-len(cells):]) / area
    fig, axes = plt.subplots(1, 2, figsize=(9, 6), layout='constrained')
    for ax, data, label in zip(axes, (density, production_density),
                               ('Densité de biomasse libre (kg/km²)', 'Production nette cumulée (kg/km²)')):
        scale = ax.scatter(x, y, c=data, s=9 + 11 * np.sqrt(area), cmap='viridis', linewidths=0)
        ax.set_aspect('equal')
        ax.invert_yaxis()
        ax.set_axis_off()
        fig.colorbar(scale, ax=ax, location='bottom', fraction=.04, label=label)
    fig.suptitle('Lac H · P1 à 1 jour · Positions des populations HydroLAKES')
    save(fig, output)


def flux_and_closure(lake, output):
    fig, axes = plt.subplots(2, 2, figsize=(10, 7), layout='constrained')
    for name, label in [('H-reference-courte', 'Croissance'), ('H-reference-courte-r0', 'Croissance nulle')]:
        frame = series(lake / name)
        axes[0, 0].plot(frame['jour'], frame['capture_kg'], label=label)
    axes[0, 0].set_ylabel('Capture cumulée (kg)')
    axes[0, 0].legend()
    case = lake / 'H-reference-courte-reserve'
    native = read(case / 'native.json')['coupled']
    request = read(case / 'native-request.json')
    result = read(case / 'result.json')
    days = native['dates']
    start = request['ecology']['observationDays'][0]
    protected_id = 'C2-J'
    protected = read(lake.parent / 'lac-entrees' / 'H-reference-courte-reserve.json')['zones'][protected_id]
    number = len(request['ecology']['cells'])
    stocks = np.asarray(native['cells']).reshape(len(days), number, 6)
    axes[0, 1].plot(days, stocks[:, protected, 0].sum(axis=1), color='#225f75')
    axes[0, 1].axvspan(start, 1., color='#bfdbbb', alpha=.5, label='Fermeture')
    axes[0, 1].set_ylabel('Stock de la réserve (kg)')
    axes[0, 1].legend()
    zone = result['geography'][protected_id]
    axes[1, 0].bar(['Net natif', 'Net estimé à la grille'],
                   [zone['finalOutwardDiffusionKg'], zone['gridOutwardDiffusionKg'] - zone['gridInwardDiffusionKg']],
                   color=['#417a37', '#97b39b'])
    axes[1, 0].set_ylabel('Flux net sortant cumulé (kg)')
    failure = lake / 'H-rd-7'
    failed = read(failure / 'result.json')
    raw = read(failure / 'native.json')['coupled']
    failed_request = read(failure / 'native-request.json')
    interface = next(i for i, edge in enumerate(failed_request['ecology']['edges'])
                     if edge['id'] == failed['errors']['fluxLocation']['edge'])
    with np.load(failure / 'reference.npz') as oracle:
        error = np.asarray(raw['flux']).reshape(len(raw['dates']), -1)[:, interface] - oracle['flux'][:, interface]
    axes[1, 1].plot(raw['dates'], error, marker='.', color='#a64123')
    axes[1, 1].axhline(.001, color='#777777', linestyle='--')
    axes[1, 1].axhline(-.001, color='#777777', linestyle='--')
    axes[1, 1].set_ylabel(f"Écart flux {failed['errors']['fluxLocation']['edge']} (kg/j)")
    for axis in (axes[0, 0], axes[0, 1], axes[1, 1]):
        axis.set_xlabel('Jour')
        axis.grid(alpha=.2)
    fig.suptitle('Lac H · Programmes appariés, fermeture et limite de flux')
    save(fig, output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    parser.add_argument('--layout', type=Path, default=Path('build-graphe-7d-1-q/campagne/p1/lac/H-rd-100/request.json'))
    args = parser.parse_args()
    figures = args.out / 'figures'
    figures.mkdir(exist_ok=True)
    lake = args.out / 'lac-final'
    stocks(args.out / 'fixtures-final/RDH10', figures / 'rdh10.png', 'RDH10 · Relève et retrait avec croissance')
    stocks(lake / 'H-reference-courte-reserve', figures / 'lac-stocks.png', 'Lac H · Une pirogue à 1 jour, réserve A')
    geography(lake / 'H-reference-courte', args.layout, figures / 'lac-maps.png')
    flux_and_closure(lake, figures / 'fermeture-et-flux.png')
