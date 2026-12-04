"""Plot the measured precision, cost and balances of the 7D.1-Q campaign."""

import argparse
import csv
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from qualify import read


PROFILES = {"p0": ("#12647b", "o-"), "p1": ("#ab4a2b", "x--")}


def save(fig, root, name):
    fig.savefig(root / name, dpi=170)
    plt.close(fig)


def sensitivity(root, summary):
    rows = []
    for profile, results in summary["profiles"].items():
        for quantum, case in results["l6"].items():
            if "meta" not in case:
                continue
            directory = root / "campagne" / profile / "sensibilite" / f"L6-{quantum}"
            times = [run["nativeAndSegmentMs"] for run in (read(directory / name) for name in
                     ("native.json", "native-repeat.json"))]
            rows.append({"profile": profile, "quantum": float(quantum), "passed": case["passed"],
                         "productionKg": case["maxProductionGlobalErrorKg"],
                         "productionRatio": case["worstProductionRatio"]["ratio"],
                         "rmsKgKm2": case["peakRms"], "stockKg": case["maxStock"]["value"],
                         "densityKgKm2": case["maxDensity"]["value"], "nativeMs": np.mean(times),
                         **{key: case["meta"][key] for key in ("physicalSteps", "transitions", "messages", "buildMs",
                                                               "observationMs", "peakWorkingSetBytes")}})
    if rows:
        with (root / "sensibilite-l6.csv").open("w", newline="", encoding="utf-8") as file:
            writer = csv.DictWriter(file, fieldnames=rows[0].keys())
            writer.writeheader()
            writer.writerows(rows)
    return rows


def plot_sensitivity(figures, rows):
    if not rows:
        return
    fig, axes = plt.subplots(2, 2, figsize=(10, 7), layout="constrained")
    for ax, key, label in zip(axes.flat, ("productionKg", "rmsKgKm2", "physicalSteps", "nativeMs"),
                              ("Écart global maximal (kg)", "Pic RMS de densité (kg/km²)",
                               "Micro-pas du coordinateur", "Exécution et suivi des segments (ms)"), strict=True):
        for profile, (color, style) in PROFILES.items():
            values = sorted((row for row in rows if row["profile"] == profile), key=lambda row: row["quantum"])
            ax.plot([row["quantum"] for row in values], [row[key] for row in values], style,
                    color=color, label=profile.upper())
        if key == "productionKg":
            ax.axhline(0.0025, color="#443a35", linestyle=":", label="Seuil L6")
        ax.set(xscale="log", yscale="log", xlabel="Quantum surfacique (kg/km²)", ylabel=label)
        ax.grid(alpha=0.25, which="both")
        ax.legend(fontsize=8)
    fig.suptitle("L6 · Précision et coût sur cinq quanta")
    save(fig, figures, "sensibilite-l6.png")


def plot_decomposition(figures, summary, root):
    profile = next((profile for profile, data in summary["profiles"].items() if data["l6"]), None)
    if profile is None:
        return
    data = summary["profiles"][profile]
    values = sorted((float(q), case["decomposition"]["finalSignedKg"]) for q, case in data["l6"].items()
                    if "decomposition" in case)
    if not values:
        return
    quantum = data["candidateKgKm2"] or values[0][0]
    path = root / "campagne" / profile / "sensibilite" / f"L6-{quantum:g}" / "decomposition.csv"
    if not path.exists():
        return
    series = np.genfromtxt(path, delimiter=",", names=True, dtype=None, encoding="utf-8")
    fig, (ax, final) = plt.subplots(1, 2, figsize=(11, 4.2), layout="constrained")
    for key, label, color in (("operators", "Opérateurs", "#12647b"),
                              ("quantification", "Quantification", "#88629d"),
                              ("trajectory", "Trajectoire", "#ab4a2b"), ("total", "Total", "#2c2c2c")):
        select = series[series["cell"] == "total"]
        ax.plot(select["day"], 1000 * select[f"{key}Kg"], label=label, color=color)
        final.plot([q for q, _ in values], [1000 * parts[key] for _, parts in values], "o-", label=label, color=color)
    ax.set(title=f"{profile.upper()} · quantum {quantum:g} kg/km²", xlabel="Jour", ylabel="Contribution signée (g)")
    final.set(title="À 7 jours", xlabel="Quantum surfacique (kg/km²)", xscale="log",
              ylabel="Contribution signée (g)")
    for axis in (ax, final):
        axis.axhline(0, color="#777777", linewidth=0.6)
        axis.grid(alpha=0.25)
    final.legend(fontsize=8)
    fig.suptitle("L6 · Décomposition de la production cumulée")
    save(fig, figures, "decomposition-l6.png")


def lake_series(root, profile, name):
    folder = root / "campagne" / profile / "lac" / name
    data = np.genfromtxt(folder / "series.csv", delimiter=",", names=True)
    with np.load(folder / "oracle.npz") as oracle:
        limits = 1e-4 * np.maximum(max(1, data["refMassKg"][0]), abs(oracle["production"]).sum(axis=1))
    return data, limits


def plot_lake(figures, summary, root):
    available = {(profile, name): case for profile, data in summary["profiles"].items()
                 for name, case in data["H"].items() if "meta" in case}
    coupled = [name for name in ("H-rd-7", "H-rd-30", "H-rd-60", "H-rd-100")
               if any((profile, name) in available for profile in PROFILES)]
    if not coupled:
        return
    fig, axes = plt.subplots(2, 2, figsize=(11, 7.5), layout="constrained")
    for profile, (color, style) in PROFILES.items():
        horizons = [name for name in coupled if (profile, name) in available]
        if not horizons:
            continue
        data, limits = lake_series(root, profile, horizons[-1])
        label = profile.upper()
        dates = data["day"]
        axes[0, 0].plot(dates, data["massKg"], style[1:], color=color, label=label)
        axes[0, 1].plot(dates, (data["productionKg"] - data["refProductionKg"]) / limits, style[1:], color=color, label=label)
        axes[1, 0].plot(dates, data["globalResidualKg"] * 1e12, style[1:], color=color, label=label)
        results = [available[profile, horizon] for horizon in horizons]
        axes[1, 1].plot([int(name.split("-")[-1]) for name in horizons],
                         [case["meta"]["physicalSteps"] for case in results], style, color=color, label=label)
    axes[0, 0].plot(dates, data["refMassKg"], ":", color="#353535", label="BDF")
    axes[0, 0].set_ylabel("Biomasse du lac (kg)")
    axes[0, 1].axhline(1, color="#777777", linestyle=":", label="Limites")
    axes[0, 1].axhline(-1, color="#777777", linestyle=":")
    axes[0, 1].set_ylabel("Écart signé de production / seuil")
    axes[0, 1].set_xlim(0, 15)
    axes[1, 0].set_ylabel("Résidu du bilan global (10⁻¹² kg)")
    axes[1, 1].axhline(500_000, color="#888888", linestyle=":", label="Budget général")
    axes[1, 1].plot([100], [1_000_000], "_", markersize=14, color="#353535", label="Budget H à 100 j")
    axes[1, 1].set_ylabel("Micro-pas du coordinateur")
    for axis in axes.flat:
        axis.set_xlabel("Jour")
        axis.legend(fontsize=8)
        axis.grid(alpha=0.25)
    fig.suptitle("Lac H · Réaction-diffusion et bilans")
    save(fig, figures, "lac-h.png")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    root = parser.parse_args().out
    summary = read(root / "qualification.json")
    figures = root / "figures"
    figures.mkdir(exist_ok=True)
    plot_sensitivity(figures, sensitivity(root, summary))
    plot_decomposition(figures, summary, root)
    plot_lake(figures, summary, root)


if __name__ == "__main__":
    main()
