"""Plot the geographical and numerical evidence without changing any source layer."""

import argparse
from pathlib import Path

import matplotlib
import numpy as np

from comparisons import SOURCES
from lake import read

matplotlib.use('Agg')
from matplotlib import pyplot as plt
from matplotlib.collections import LineCollection
from matplotlib.colors import LogNorm
from matplotlib.patches import Polygon
from matplotlib.ticker import MaxNLocator


def save(fig, folder, name):
    fig.savefig(folder/name, dpi=170, bbox_inches='tight')
    plt.close(fig)


def backdrop(ax, lake):
    for ring in lake['geometry']['coordinates']:
        ax.add_patch(Polygon(ring, facecolor='#eaf1f4', edgecolor='#87a8b6', linewidth=.6))
    ax.autoscale_view()
    ax.set_aspect(1/np.cos(np.deg2rad(16.2)))
    ax.set_xlabel('Longitude WGS84 (°)')
    ax.set_ylabel('Latitude WGS84 (°)')


def maps(root, folder, edge_index):
    geography = read(root/'E0572-geographie.json')
    edges = read(root/'interfaces-geographie.json')
    lake = read(SOURCES/'lac-de-guiers.hydrolakes.geojson')['features'][0]
    parts = {entry['properties']['node_id']:entry for entry in
             read(SOURCES/'guiers-native-parts.geojson')['features']}
    lines = [row['centroidLink']['coordinates'] for row in edges]
    chosen = geography['interface']
    adjacent = {chosen['source'], chosen['target']}
    fig, (left,right) = plt.subplots(1, 2, figsize=(11.5, 7), width_ratios=[.8,1.4], layout='constrained')
    for ax in (left,right):
        backdrop(ax,lake)
        ax.add_collection(LineCollection(lines, colors='#9bb1ba', linewidth=.5))
        coordinates = np.array(chosen['centroidLink']['coordinates'])
        ax.plot(*coordinates.T, color='#b02742', lw=2.5, zorder=4)
    left.set_title('Lac de Guiers')
    left.xaxis.set_major_locator(MaxNLocator(4))
    left.scatter(*coordinates.mean(axis=0), edgecolors='#b02742', facecolors='none', s=120, lw=1.8)
    selected = {entry['id'] for entry in geography['populations']}
    for name in selected:
        feature = parts[name]
        ring = np.array(feature['geometry']['coordinates'][0])
        right.add_patch(Polygon(ring, facecolor='#eda29d' if name in adjacent else '#d2ebdf',
                                edgecolor='#71868b', linewidth=.9, alpha=.8))
        p = feature['properties']
        right.annotate(name, (p['lon'],p['lat']), xytext=(4,5), textcoords='offset points',
                       fontsize=8, weight='bold' if name in adjacent else 'normal', zorder=5)
    right.annotate('', xy=coordinates[1], xytext=coordinates[0],
                   arrowprops=dict(arrowstyle='->', color='#b02742', lw=2.6), zorder=6)
    rings = np.vstack([parts[name]['geometry']['coordinates'][0] for name in selected])
    right.set(xlim=(rings[:,0].min()-.004, rings[:,0].max()+.004),
              ylim=(rings[:,1].min()-.004, rings[:,1].max()+.004),
              title='E0572 et ses populations voisines')
    fig.suptitle('Orientation positive de C0370 vers C0391', fontsize=14)
    save(fig,folder,'E0572-carte.png')

    data = np.load(root/'P1/graphe.npz')
    error = np.abs(data['error']).max(axis=0)
    hits = error > .001
    fig, ax = plt.subplots(figsize=(7.3, 8), layout='constrained')
    backdrop(ax,lake)
    normalized = LineCollection(lines, cmap='viridis', norm=LogNorm(vmin=1e-7,vmax=.002), linewidth=1.3)
    normalized.set_array(np.maximum(error, 1e-7))
    ax.add_collection(normalized)
    ax.add_collection(LineCollection([line for line, hit in zip(lines, hits) if hit], colors='#e34c42', linewidth=2.6))
    ax.plot(*np.asarray(lines[edge_index]).T, color='#651964', lw=3, label='E0572')
    ax.plot([], [], color='#e34c42', lw=2.6, label='Dépassements de 0,001 kg/j')
    ax.legend(loc='lower left')
    ax.set_title('Maximum de l’erreur absolue par interface · J0 à J7', pad=12)
    fig.colorbar(normalized, ax=ax, shrink=.7, label='kg/j')
    save(fig,folder,'distribution-spatiale.png')


def flux(root, folder, edge):
    source = root/'P1'
    series = np.load(source/'graphe.npz')
    jets = np.load(source/'jets-E0572.npz')
    cumulative = np.load(source/'integrales-E0572.npz')
    date = jets['closed'][:,0]
    days = series['days']
    fig, axes = plt.subplots(2, 2, figsize=(11, 7.4), layout='constrained')
    a,b,c,d = axes.flat
    a.plot(date,jets['routed']*1000,color='#175f76',label='Flux natif aux dates fermées')
    a.plot(days,series['flux'][:,edge]*1000,'o',color='#175f76',ms=4,label='Restitution journalière')
    a.plot(days,series['ref'][:,edge]*1000,'--',color='#211c25',label='BDF fin')
    a.set_ylabel('Flux (g/j)')
    a.legend(fontsize=8)
    b.plot(date,jets['error'][:,0]*1000,color='#a33851',label='Erreur native − BDF')
    b.plot(days,series['error'][:,edge]*1000,'o',color='#a33851',ms=4)
    for sign in (-1,1):
        b.axhline(sign,color='#66747a',ls='--',lw=.8)
    b.axvline(6,color='#a0a7a8',ls=':',lw=.8)
    b.set_ylabel('Erreur instantanée (g/j)')
    c.plot(date,jets['trajectoire'][:,0]*1000,color='#ad3e55',label='Trajectoire')
    c.plot(date,jets['quantification'][:,0]*1000,color='#407a41',label='Quantification')
    c.plot(date,jets['operators'][:,0]*1000,':',color='#343c83',label='Opérateurs')
    c.set_ylabel('Contributions signées (g/j)')
    c.legend(fontsize=8)
    d.plot(cumulative['days'],cumulative['native']*1000,color='#175f76',label='Natif intégré')
    d.plot(cumulative['days'],cumulative['reference']*1000,'--',color='#211c25',label='Référence BDF')
    d.set_ylabel('Transfert net cumulé (g)')
    d.legend(fontsize=8)
    for ax in axes.flat:
        ax.grid(alpha=.2)
        ax.set_xlabel('Jour')
    fig.suptitle('E0572 · Réaction-diffusion sans pêche · 0,0005 kg/km²', fontsize=14)
    save(fig,folder,'E0572-flux-et-transfert.png')


def refinement(root, folder, edge):
    fig, (left,right) = plt.subplots(1, 2, figsize=(10,4.3), layout='constrained')
    for name, label, color in [('P1','0,0005 kg/km²','#ad3e55'), ('P1-7D.2-F','0,00025 kg/km²','#175f76')]:
        path = root/name/'graphe.npz'
        if path.exists():
            with np.load(path) as z:
                left.plot(z['days'],np.abs(z['error']).max(axis=1)*1000,'o-',label=label,color=color)
                right.plot(z['days'],z['error'][:,edge]*1000,'o-',label=label,color=color)
    left.axhline(1,ls='--',color='#66747a',lw=.8)
    for sign in (-1,1):
        right.axhline(sign,ls='--',color='#66747a',lw=.8)
    left.set_ylabel('Maximum absolu sur 679 interfaces (g/j)')
    right.set_ylabel('Erreur signée sur E0572 (g/j)')
    for ax in (left,right):
        ax.set_xlabel('Jour')
        ax.grid(alpha=.2)
        ax.legend(fontsize=8)
    fig.suptitle('Effet du raffinement sur les restitutions journalières')
    save(fig,folder,'comparaison-quanta.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    folder = args.output/'figures'
    folder.mkdir(exist_ok=True)
    edge = next(i for i,e in enumerate(read(args.output/'interfaces-geographie.json')) if e['edge'] == 'E0572')
    maps(args.output, folder, edge)
    flux(args.output, folder, edge)
    refinement(args.output, folder, edge)
