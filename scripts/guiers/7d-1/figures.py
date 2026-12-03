"""Produce scientific figures from 7D.1 CSV and JSON evidence."""

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np


def series(root, profile, name):
    return np.genfromtxt(root / "campagne" / profile / name / "series.csv",
                         delimiter=",", names=True)


def draw(ax, data, key, label, *args, **kwargs):
    ax.plot(data["day"], data[key], *args, label=label, **kwargs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    root = parser.parse_args().out
    p0, p1 = "p0", "p1"
    results = json.loads((root / "qualification.json").read_bytes())["profiles"]
    history = json.loads((root / "historique" / "comparaison.json").read_bytes())
    figs = root / "figures"
    figs.mkdir(exist_ok=True)
    l1 = series(root, p0, "L1")
    l6 = {p: series(root, p, "L6") for p in (p0, p1)}
    pure = series(root, p0, "H-pure")
    growth = series(root, p0, "H-growth")
    fig, panels = plt.subplots(3, 2, figsize=(11.5, 10), layout="constrained")
    ax = panels[0, 0]
    draw(ax, l1, "firstStockKg", "Natif P0", color="#14546a")
    draw(ax, l1, "refFirstStockKg", "Solution analytique", "--", color="#d04f2a")
    ax.set(title="L1 · Croissance isolée", ylabel="Biomasse (kg)")
    ax = panels[0, 1]
    draw(ax, growth, "massKg", "Croissance seule", color="#14546a")
    draw(ax, growth, "refMassKg", "Référence analytique", "--", color="#d04f2a")
    draw(ax, pure, "massKg", "Diffusion seule", color="#487348")
    ax.set(title="H · Témoins à conditions initiales communes", ylabel="Biomasse du lac (kg)", xlim=(0, 7))
    ax = panels[1, 0]
    draw(ax, l6[p0], "productionKg", "P0", color="#14546a")
    draw(ax, l6[p1], "productionKg", "P1", ":", color="#825397", linewidth=2)
    draw(ax, l6[p0], "refProductionKg", "Référence BDF", "--", color="#d04f2a")
    ax.set(title="L6 · Production nette cumulée", ylabel="Production (kg)")
    ax = panels[1, 1]
    for profile, color, style in [(p0, "#14546a", "-"), (p1, "#825397", ":")]:
        data = l6[profile]
        ax.plot(data["day"], data["productionKg"] - data["refProductionKg"],
                style, label=profile.upper(), color=color, linewidth=2)
    limit = results[p0]["cases"]["L6"]["worstProductionRatio"]["limitKg"]
    ax.axhline(limit, label="Seuil de qualification", color="#a4412d", linestyle="--")
    ax.axhline(-limit, color="#a4412d", linestyle="--")
    ax.set(title="L6 · Écart de production à BDF", ylabel="Écart signé (kg)")
    ax = panels[2, 0]
    draw(ax, pure, "variance", "Diffusion seule", color="#487348")
    draw(ax, pure, "refVariance", "Référence BDF", "--", color="#d04f2a")
    ax.set(title="H · Variance surfacique", ylabel="Variance ((kg/km²)²)")
    ax = panels[2, 1]
    draw(ax, pure, "maxFluxKgDay", "Natif P0", color="#14546a")
    draw(ax, pure, "refMaxFluxKgDay", "Référence BDF", "--", color="#d04f2a")
    ax.set(title="H · Maximum des flux diffusifs absolus", ylabel="Débit (kg/j)")
    for ax in panels.flat:
        ax.set_xlabel("Jour")
        ax.legend(fontsize=8)
        ax.grid(alpha=0.25)
    fig.savefig(figs / "trajectoires.png", dpi=170)
    plt.close(fig)

    fig, panels = plt.subplots(1, 3, figsize=(12.5, 4.5), layout="constrained")
    ax = panels[0]
    x = np.arange(2)
    for i, p in enumerate((p0, p1)):
        ax.bar(x + (i - 0.5) * 0.32,
               [history[f"{p}-logistic"][key]["value"] for key in ("density", "coherence")],
               0.32, label=p.upper())
    ax.axhline(0.10, color="#a4412d", linestyle="--", label="Seuil")
    ax.set_xticks(x, ["Densité vs BDF", "Densité vs B/A"])
    ax.set(title="Rejeu logistique · H à 100 j", ylabel="Écart maximal (kg/km²)")
    ax.legend(fontsize=8)
    ax = panels[1]
    draw(ax, l6[p0], "maxLocalResidualKg", "Maximum local", color="#14546a")
    draw(ax, l6[p0], "globalResidualKg", "Lac, signé", color="#825397")
    ax.set(title="L6 · Fermeture des bilans", ylabel="Résidu (kg)", xlabel="Jour")
    ax.legend(fontsize=8)
    ax = panels[2]
    names = ["L1", "L6", "H-growth", "H-pure"]
    x = np.arange(len(names))
    for i, p in enumerate((p0, p1)):
        ax.bar(x + (i - 0.5) * 0.32,
               [results[p]["cases"][name]["meta"]["physicalSteps"] for name in names],
               0.32, label=p.upper())
    ax.set_xticks(x, ["L1", "L6", "H croissance", "H diffusion"], rotation=20)
    ax.set(title="Activité du calendrier natif", ylabel="Micro-pas physiques", yscale="log")
    ax.legend(fontsize=8)
    for ax in panels:
        ax.grid(axis="y", alpha=0.25)
    fig.savefig(figs / "profils-et-bilans.png", dpi=170)
    plt.close(fig)


if __name__ == "__main__":
    main()
