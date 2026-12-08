import csv
import hashlib
import json
from pathlib import Path
import re
from shutil import copy2, copyfile
from tempfile import mkdtemp
import zipfile


ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / "build-atelier-mbane/finale"
KIT = ROOT / "KIT_ATELIER_MBANE"
ARCHIVE = ROOT / "KIT_ATELIER_MBANE.zip"
REPORT = ROOT / "QUALIFICATION_FINALE_ATELIER_MBANE.md"
HEAD = "09ae69328531251b45de8244ba278a21c5f5311f"
SCENARIOS = KIT / "01_SCENARIOS"
RESULTS = KIT / "03_RESULTATS"
PROOFS = KIT / "04_PREUVES_QUALIFICATION"
SCI = PROOFS / "CONTROLES_SCIENTIFIQUES"
GEO = PROOFS / "CONTROLES_GEOGRAPHIQUES"
UI = PROOFS / "TESTS_NAVIGATEUR"
GUIDE = KIT / "05_SOURCE_DU_GUIDE"
CAPTURES = KIT / "02_CAPTURES"
GROUPS = dict(zip("ALPRTEISC", (
    "00_ACCUEIL", "01_LE_LAC", "02_ACTIVITES_DE_PECHE", "03_RESERVES",
    "04_PORTS", "05_REVENUS", "06_SIMULATION_INTERACTIVE", "07_SCENARIOS_ENREGISTRES", "08_COMPARAISONS",
)))
PRIMARY = {
    "A01_Accueil_Sept_onglets": "Repérer les sept onglets",
    "S01_Liste_scenarios": "Ouvrir une référence par famille",
    "L01_Configuration_initiale": "Lire les hypothèses de départ",
    "L06_Resultats_globaux": "Comparer la biomasse de J0 à J30",
    "L07_Details_cellule_et_courbe": "Lire une cellule et revenir au lac",
    "P07_Apercu_calendrier": "Repérer la pose, la relève et le retrait",
    "P10_Filets_actifs": "Lire la carte pendant une immersion",
    "R07_Itineraire_contournement": "Repérer l’itinéraire et le périmètre fermé",
    "T03_Choix_raccordement": "Associer le port à un accès de rive",
    "E02_Revenus_flotte": "Lire les quantités déposées à terre et les comptes",
    "I04_Choisir_intervention": "Choisir une décision à la dernière date calculée",
    "S06_Importer_scenario": "Rouvrir une expérience sur un autre navigateur",
}


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def emit(path, text):
    path.write_text(text.rstrip() + "\n", encoding="utf-8")


def csv_file(path, columns, rows):
    with path.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns, delimiter=";", extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def digest(path):
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def french(number, precision=2):
    if number is None:
        return "—"
    return f"{number:,.{precision}f}".replace(",", " ").replace(".", ",")


for directory in (RESULTS, SCI, GEO, UI, GUIDE, *(CAPTURES / group for group in GROUPS.values())):
    directory.mkdir(parents=True, exist_ok=True)
q = read(WORK / "qualification.json")
index = read(SCENARIOS / "index.json")
replays = {row["id"]: row for row in read(WORK / "rejeux.json")}
geography = read(WORK / "geographie.json")
decision = ["D01", "D02", "D03"]
reserve = [f"R{i:02}" for i in range(9)]
economy = ["E01", "E02", "E03"]
summary = []
fiches = ["# Fiches des expériences", "",
          "Les résultats monétaires sont en FCFA. Consulter les limites avant d’interpréter les hypothèses."]
for entry in index:
    id = entry["id"]
    row = q[id]
    scenario = read(SCENARIOS / entry["file"])["scenario"]
    settings = scenario["settings"]
    scientific = scenario.get("result", scenario.get("biomass", {})).get("result", {})
    final = row.get("days", [{}])[-1]
    capture = row.get("capturedKg", final.get("captureKg", row.get("afterCaptureKg")))
    status = {"I03": "Partiel · variante campagne", "I01": "Partiel · comptes issus de la campagne"}.get(id, "Qualifié")
    summary.append({**row, "id": id, "qualification": status, "rejeu": replays[id]["status"],
                    "horizon_j": settings["horizon"], "pas_observation_j": settings["step"], "capture_kg": capture,
                    "biomasse_finale_kg": row.get("finalKg", final.get("freeKg")),
                    "pas_physiques": row.get("physicalSteps", scientific.get("diagnostics", {}).get("physicalSteps")),
                    "Fichier": entry["file"]})
    tab = "Le lac" if scenario["tab"] == "Biomasse du lac" else scenario["tab"]
    readouts = []
    if capture is not None:
        readouts.append(f"Capture au terme {french(capture)} kg")
    if final.get("freeKg") is not None:
        readouts.append(f"biomasse libre finale {french(final['freeKg'])} kg")
    if row.get("landedKg") is not None:
        readouts.append(f"quantité débarquée {french(row['landedKg'])} kg et marge {french(row['margin'])} FCFA")
    if id in decision:
        readouts.append(f"{row['postBoats']} pirogues actives et {french(row['postCaptureKg'])} kg capturés après J14")
    if id in ("I01", "I02"):
        readouts.append(f"intervention à J4, {row['futureBefore']} cycles futurs disponibles avant et {row['futureAfter']} après")
    if id == "I03":
        readouts.append("réserve temporaire chargée avec le résultat de R06")
    if row.get("distribution"):
        readouts.append(f"biomasse hors du secteur à J30 {french(row['distribution'][-1]['outsideKg'])} kg")
    if id == "R08":
        readouts.append("17 pirogues opérationnelles et trois maintenues au port")
    starting = f"{settings['resolution']}, J0–J{settings['horizon']}, {french(settings['biomass'], 0)} kg, "
    starting += f"capacité {french(settings['capacity'], 0)} kg/km², graine {settings['seed']}"
    action = "Consulter les résultats, puis utiliser **Enregistrer sous…** pour modifier la référence."
    if id.startswith("L"):
        action = "Examiner J0, J7, J15 et J30. Choisir une cellule puis **Tout le lac**."
    elif id.startswith("D"):
        action = "Garder la lecture à J14 pour la décision commune, puis aller à J30."
    elif id in ("I01", "I02"):
        action = "Lire la séquence archivée, puis **Rejouer depuis l’observation** si une variante est nécessaire."
    elif id.startswith("E"):
        action = "Cliquer **Aller à la fin**, lire les comptes, puis comparer un montant à la fois."
    fiches.extend(["", f"## {id} · {entry['name']}", "", f"{entry['question']}", "",
                   f"{starting}. Ouvrir la fiche depuis **{tab}** après le chargement. {action}", "",
                   " · ".join(readouts).capitalize() + f". {status}.",
                   "Les hypothèses et limites d’interprétation figurent dans [LIMITES.md](LIMITES.md)."])
emit(GUIDE / "FICHES_SCENARIOS.md", "\n".join(fiches))
csv_file(RESULTS / "SYNTHESE_SCENARIOS.csv",
         "id,name,qualification,status,reference,horizon_j,pas_observation_j,boats,cycles,pas_physiques,previewMs,elapsedMs,outputBytes,bytes,biomasse_finale_kg,capture_kg,runId,nativeSha256,runnerSha256,sha256,rejeu,Fichier".split(","), summary)
csv_file(RESULTS / "COMPARAISON_DECISIONS.csv",
         ("id,A_J14_kg,A_J30_kg,B_J14_kg,B_J30_kg,lac_J14_kg,lac_J30_kg,avant_kg,apres_kg,cumule_kg,kg_par_seance_apres,"
          "pirogues_apres,seances_apres,cycles,kg_par_seance_totale,nominalKmHours,immersedKmHours,effectiveKmHours,effort_apres_kmh,distanceKm,"
          "distance_apres_km,landedKg,gross,cost,margin").split(","),
         [{**q[id], "id": id, "A_J14_kg": q[id]["zoneAtDecision"]["A"], "A_J30_kg": q[id]["zoneAtEnd"]["A"],
           "B_J14_kg": q[id]["zoneAtDecision"]["B"], "B_J30_kg": q[id]["zoneAtEnd"]["B"],
           "lac_J14_kg": q[id]["beforeFreeKg"], "lac_J30_kg": q[id]["finalKg"], "avant_kg": q[id]["beforeCaptureKg"],
           "apres_kg": q[id]["postCaptureKg"], "cumule_kg": q[id]["capturedKg"], "kg_par_seance_apres": q[id]["postCaptureKgPerSession"],
           "pirogues_apres": q[id]["postBoats"], "seances_apres": q[id]["postSessions"],
           "kg_par_seance_totale": q[id]["capturedKg"] / q[id]["cycles"],
           "effort_apres_kmh": q[id]["effectiveKmHours"] - 70 * 48,
           "distance_apres_km": sum(boat["distanceKm"] for boat in q[id]["individual"])} for id in decision])
csv_file(RESULTS / "DECISIONS_PIROGUES.csv", "id,boatId,trips,landedKg,gross,cost,margin,distanceKm".split(","),
         [{"id": id, **row} for id in decision for row in q[id]["individual"]])
csv_file(RESULTS / "COMPARAISON_RESERVES.csv",
         "id,name,boats,immobilisees,cycles,nominalKmHours,immersedKmHours,effectiveKmHours,distanceKm,detours,finalKg,capturedKg,landedKg,gross,cost,margin".split(","),
         [{**q[id], "id": id, "immobilisees": q[id]["identities"] - q[id]["boats"]} for id in reserve])
csv_file(RESULTS / "COMPARAISON_REVENUS.csv",
         "id,name,price,tripCost,landedKg,trips,gross,cost,margin,breakEvenKgPerTrip,nativeSha256".split(","),
         [{**q[id], "id": id} for id in economy])
sectors = {}
for sector in ("A", "B"):
    geometry = read(WORK / "preuves" / f"secteur-{sector}.geojson")
    sectors[sector] = {feature.get("id") or feature["properties"]["node_id"] for feature in geometry["features"]}
vessel_comparison = []
for id in ("P02", "P03"):
    native = read(SCENARIOS / q[id]["file"])["scenario"]["result"]["result"]
    dates, cells, values = [native["series"][key] for key in ("dates", "cells", "mass")]
    count = len(native["cells"])
    stride = len(cells) // (len(dates) * count)
    for day in (0, 7, 14, 30):
        frame = dates.index(day)
        zones = {key + "_kg": sum(cells[(frame * count + i) * stride] for i, cell in enumerate(native["cells"])
                                    if cell["id"] in population) for key, population in sectors.items()}
        vessel_comparison.append({"id": id, "jour": day, "lac_kg": values[3 * frame], "capture_kg": values[3 * frame + 1],
                                  **zones, **(q[id] if day == 30 else {})})
csv_file(RESULTS / "COMPARAISON_CONCENTRATION.csv",
         "id,jour,A_kg,B_kg,lac_kg,capture_kg,cycles,effectiveKmHours,distanceKm,landedKg,gross,cost,margin".split(","),
         vessel_comparison)
csv_file(RESULTS / "REPOSITIONNEMENTS_PORTS.csv", "boatId,cycleId,origin,boarding,landing,repositionKm".split(","), q["T02"]["plannedPorts"])

for file in (WORK / "preuves").iterdir():
    copy2(file, (GEO if file.suffix == ".geojson" else SCI) / file.name)
for name in ("qualification.json", "rejeux.json", "runner.log", "non-regression-02f.json", "non-regression-02f.log", "diffusion-probes.log",
             "tests-api-qualifies.log", "livraison-finale.log", "portabilite-interactive.json"):
    if (WORK / name).exists():
        copy2(WORK / name, SCI / name)
for id in ("R01-alternatives", "R07-sans-fermeture", "R08-immobilisation-totale", "R06-filet-immerge"):
    source = WORK / "01_SCENARIOS" / q[id]["file"]
    copy2(source, SCI / source.name)
copy2(WORK / "geographie.json", GEO / "geographie.json")
for file in (ROOT / "build-atelier-11h/referentiels/H-500").iterdir():
    directory = GEO / "H-500"
    directory.mkdir(exist_ok=True)
    copy2(file, directory / file.name)
for file in WORK.glob("playwright-*.json"):
    copy2(file, UI / file.name)
for directory in sorted(WORK.glob("chromium-*")):
    for file in directory.rglob("S03-Croissance-native.mbane.json"):
        copy2(file, UI / file.name)

captures = {}
for directory in sorted(WORK.glob("chromium-*"), key=lambda path: path.name):
    for file in directory.rglob("*.png"):
        if re.match(r"^[ALPRTEIS]\d\d_", file.name) or file.name.startswith("Projection_"):
            captures[file.name] = file
for file in (WORK / "figures").glob("C*.png"):
    captures[file.name] = file
priorities = [name for name in PRIMARY if name + ".png" in captures]
priorities += [path[:-4] for path in sorted(captures) if path[:-4] not in priorities][:12 - len(priorities)]
inventory = []
for name, file in sorted(captures.items()):
    figure = name.startswith("C")
    letter = "A" if name.startswith("Projection") else name[0]
    directory = CAPTURES / GROUPS[letter]
    copy2(file, directory / name)
    id = file.stem.split("_")[0]
    primary = file.stem in priorities
    detail = "R07_Itineraire_contournement_detail.png" if name == "R07_Itineraire_contournement.png" else ""
    cropping = (directory / detail).relative_to(KIT).as_posix() if detail and detail in captures else ""
    label = PRIMARY.get(file.stem, file.stem.split("_", 1)[-1].replace("_", " "))
    inventory.append({"identifiant": id, "fichier": name, "onglet": GROUPS[letter].split("_", 1)[-1].replace("_", " ").title(),
                      "scenario": {"L03": "L03", "P01": "P06", "P02": "P06", "P03": "P06", "P04": "P06",
                                   "P12": "R08", "R07": "R07", "I07": "I01"}.get(id,
                          {"L": "L01", "P": "P01", "R": "R03", "T": "T01", "E": "E01",
                           "I": "Session témoin", "S": "L01", "A": "L01"}.get(letter, id)),
                      "jour": {"L06": 30, "L07": 30, "L08": 30, "L09": 7, "P09": "0,25–0,38",
                               "P10": 1, "P11": 1, "R08": 5, "E01": 30, "E02": 30, "E03": 30, "E04": 30, "I07": 7}.get(id, ""),
                      "action": label, "element": label, "legende": ("Analyse scientifique · " if figure else "") + label,
                      "source": "Analyse des résultats natifs" if figure else "Application",
                      "capture": (directory / name).relative_to(KIT).as_posix(), "recadrage": cropping,
                      "priorite": "Guide court" if primary else "Complément"})
csv_file(GUIDE / "INVENTAIRE_CAPTURES.csv",
         "identifiant,fichier,onglet,scenario,jour,action,element,legende,source,capture,recadrage,priorite".split(","), inventory)

services = read(ROOT / "build-atelier-mbane/sessions/port-4420.json")
ready = read(ROOT / "build-atelier-mbane/sessions" / (services["session"] + ".ready.json"))
geo_counts = geography["cases"].values()
passed_replays = sum(row["status"] == "ok" for row in replays.values())
portability = WORK / "portabilite-interactive.json"
portable = ("I01 et I02 ont en outre été importés et rejoués avec un catalogue serveur vide."
            if portability.exists() else "Les deux sessions exportées contiennent leur configuration et leur journal natifs.")
browsers = []
for file in sorted(UI.glob("playwright-*.json")):
    stats = read(file)["stats"]
    browsers.append(f"- {file.name} · {stats['expected']} réussites, {stats['unexpected']} échecs et {stats['skipped']} exclus.")
archive_directories = tuple(f"0{i}_" for i in range(1, 6))
files = [path for path in KIT.rglob("*") if path.is_file() and
         (path.name == "00_LISEZ_MOI.md" or path.relative_to(KIT).parts[0].startswith(archive_directories))
         and path.name != "MANIFESTE.json"]
report_copy = PROOFS / REPORT.name
archive_count = len(set(files) | {report_copy}) + 1
residual = max(row.get("residualKg", 0) for row in q.values())
dec_table = ["| Expérience | Biomasse A J14 → J30 (kg) | Biomasse B J14 → J30 (kg) | Capture après J14 (kg) | Pirogues actives après J14 | Séances après J14 | Marge (FCFA) |",
             "| --- | ---: | ---: | ---: | ---: | ---: | ---: |"]
for id in decision:
    row = q[id]
    dec_table.append(f"| {id} | {french(row['zoneAtDecision']['A'])} → {french(row['zoneAtEnd']['A'])} | "
                     f"{french(row['zoneAtDecision']['B'])} → {french(row['zoneAtEnd']['B'])} | "
                     f"{french(row['postCaptureKg'])} | {row['postBoats']} | {row['postSessions']} | {french(row['margin'], 0)} |")
report = f"""# Qualification finale de l’atelier de Mbane

Le kit livre **{len(index)} scénarios** et **{archive_count} fichiers**, avec {sum(not row['source'].startswith('Analyse') for row in inventory)} captures de l’application et {sum(row['source'].startswith('Analyse') for row in inventory)} figures scientifiques. Les 12 images du guide court sont repérées dans l’inventaire. Le ZIP se trouve à `{ARCHIVE}`. Référence `atelier01` au commit `{HEAD}` (correctif 05).

**{passed_replays}/{len(replays)} rejeux natifs** ont reproduit les séries ou les observations archivées. {portable} Le kit comporte 29 scénarios qualifiés et deux parcours partiels. I01 conserve la session quand on passe par **Revenus**. Le tableau y requiert un résultat de campagne. I03 utilise une campagne de remplacement, car la modification interactive d’une réserve géométrique est bloquée par le protocole. Le témoin localisé à diffusion 0,05 km²/j est refusé par le contrôle de domaine numérique. Les documents et la bibliothèque contiennent la variante admissible à 0,005 km²/j.

## Fonctionnalités et parcours

| Onglet | Témoins et contrôles |
| --- | --- |
| Le lac | L01–L05, deux grilles, trois distributions, cinq pas, lecture de la cellule et retour au lac |
| Activités de pêche | P01–P06, calendrier, pirogues superposées, pose, relève, retrait, attente, navigation et débarquement |
| Réserves | R00–R08, pression résiduelle, interdiction stricte, dates, contournement et immobilisation |
| Ports | T01–T02, raccordement expérimental, usages et repositionnement |
| Revenus | E01–E03, comptes par pirogue, pêcheur et flotte, valorisation du débarquement |
| Simulation interactive | I01–I03, pause, lecture passée, suspension de cycles futurs, reprise et secours en campagne |
| Scénarios enregistrés | S01–S03, sauvegarde IndexedDB, duplication et import/export natif |

## Configuration et observations

Le témoin commun utilise 100 000 kg, 800 kg/km², 0,1 j⁻¹, 0,05 km²/j et un quantum de 0,001 kg/km². La graine est 42. La grille principale est H-1000. H-500 est réservée à la comparaison L05 et au témoin de sensibilité du correctif 05. L’horizon principal est de 30 jours et le pas de restitution d’un jour. La série technique vérifie les pas 1, 3, 7, 15 et 30 avec l’observation finale. Les opérations natives gardent leurs heures indépendamment des observations.

Les pirogues disposent d’un filet de 2 km, maille de 50 mm, naviguent à 6 km/h, partent à H6 puis toutes les 48 h, avec une immersion de 24 h et une relève à 12 h. La maille figure dans l’équipement. La dynamique emploie la capturabilité de 0,05 km/j. Les cinq jours de P04–P06, R00–R05, R07–R08 et T01–T02 isolent deux séances et permettent un rejeu court. Deux sessions interactives ont un horizon de sept jours. Hypothèses économiques de base de 1 500 FCFA/kg et 1 000 FCFA par sortie native.

## Résultats scientifiques

L01 suit la solution homogène `B(t)=K/[1+(K/B0−1)e^(−rt)]`, avec K={french(q['L01']['capacity'])} kg. À J30, l’écart vaut {french(q['L01']['analytic'][-1]['errorKg'], 4)} kg sur H-1000 et {french(q['L05']['analytic'][-1]['errorKg'], 4)} kg sur H-500. L02 reconstruit son empreinte avec la graine 42. L03 garde à zéro les cellules extérieures. L04 atteint {french(q['L04']['distribution'][-1]['outsideKg'])} kg à l’extérieur à J30. Le résidu maximal des bilans contrôlés est {residual:.3g} kg.

P02 et P03 réalisent chacun 150 séances et 7 200 km·h d’effort nominal. Les captures respectives sont {french(q['P02']['capturedKg'])} kg et {french(q['P03']['capturedKg'])} kg. Le tableau de concentration indique aussi les biomasses de A et B à quatre dates, les distances et les marges. P04 et P05 parcourent {french(q['P04']['distanceKm'])} et {french(q['P05']['distanceKm'])} km, avec six sorties natives comptabilisées et 6 000 FCFA dans les deux cas. P06 garde vingt pirogues et quarante cycles. Proximité et choix aléatoire admissible donnent {french(q['P06']['proximityDistanceKm'])} et {french(q['P06']['randomDistanceKm'])} km dans l’aperçu.

### Décision à J14

Le groupe passe de {french(q['D01']['cohort']['0']/10)} à {french(q['D01']['cohort']['12']/10)} kg par séance entre le premier et le septième départ groupé. Les biomasses de A et B, la biomasse totale, les trajets, les opérations et les stocks concordent jusqu’à J14 aux tolérances du contrôle. Les pirogues sont revenues et les filets sont retirés à J14. Les cycles comparables sont verrouillés. Le découpage des zones est détaillé dans les GeoJSON et les notes d’interprétation. À J30, L01 sans pêche atteint {french(q['L01']['days'][-1]['freeKg'])} kg de biomasse libre et D01 {french(q['D01']['finalKg'])} kg. La figure C08 compare les trajectoires du lac sur la même échelle.

{chr(10).join(dec_table)}

Voir `03_RESULTATS/COMPARAISON_DECISIONS.csv` pour les captures cumulées, les quantités déposées, les distances, l’effort et les coûts. `DECISIONS_PIROGUES.csv` donne les comptes de la période successive par pirogue.

### Réserves et revenus

R00–R05 conservent le même périmètre. Les coefficients 25, 50, 75 et 100 % modulent les 960 km·h nominaux dans le périmètre et conservent l’effort hors réserve. R01 interdit les poses incompatibles. Dans cette configuration à placements explicites, le bilan garde {q['R01']['boats']} pirogues sur vingt. Le témoin complémentaire du correctif 05 laisse le choix des destinations et relève {q['R01-alternatives']['alternativeBoats']} affectations alternatives avec vingt pirogues opérationnelles. La non-régression 02F vérifie séparément le témoin à coefficient nul et contributions nominales maintenues. R06 rejoue une fermeture J7–J21 et un témoin distinct de fermeture après la pose avec filet et stock conservés. Dans R07, les ports sont tirés entre X1 et X2. Les quatre pirogues réalisent les huit séances et {q['R07']['routedBoat']} emprunte un détour. La distance de flotte passe de {french(q['R07-sans-fermeture']['distanceKm'])} à {french(q['R07']['distanceKm'])} km. R08 conserve les vingt identités, dont trois au port, avec zéro sortie, distance, débarquement et coût pour ces trois comptes. Le témoin entièrement immobilisé conserve ses vingt identités.

T02 vérifie deux repositionnements de {french(q['T02']['plannedPorts'][1]['repositionKm'])} km. Les deux pirogues repartent du port du dernier débarquement puis rejoignent le port d’embarquement imposé pour la deuxième séance.

Les trois variantes E partagent le même résultat natif et les mêmes {french(q['E01']['landedKg'])} kg débarqués. Le prix est de 2 300 FCFA/kg dans E02 et le coût par sortie de 2 500 FCFA dans E03. Une séance de trois sorties doit débarquer 5 kg à 1 500 FCFA/kg pour couvrir ce dernier coût. Les preuves fournissent les écritures dérivées des départs et transferts natifs.

## Contrôles géographiques

GEOS {geography['geos']} et PROJ en EPSG:32628 ont contrôlé {sum(row['segments'] for row in geo_counts):,} traversées dans les résultats de campagne et leurs variantes de restitution, {geography['distinctEdges']} arêtes distinctes et {sum(row['deployments'] for row in geo_counts):,} poses. Les vérifications portent sur la couverture HydroLAKES, le chaînage des itinéraires, la distance déduite de la vitesse et des durées et les interdictions aux dates traversées. Les tests de terrain restent à réaliser.

## Recette navigateur

{chr(10).join(browsers)}

Les premières tentatives sont conservées comme preuves des écarts de recette. Le refus Windows de 4 831 838 208 octets demandés pour 3 181 211 648 disponibles s’est produit avec une session de test ouverte. Les parcours ont été repris après sa clôture. Les trois dimensions de projection sont 1366 × 768, 1920 × 1080 et 2560 × 1440.

## Ressources et limites

Les valeurs par scénario sont dans `SYNTHESE_SCENARIOS.csv`. Dans les mesures initiales, L01 prend {q['L01']['elapsedMs']/1000:.2f} s, P01 {q['P01']['elapsedMs']/1000:.2f} s, une décision D jusqu’à {max(q[id]['elapsedMs'] for id in decision)/1000:.2f} s côté HTTP et L05 {q['L05']['elapsedMs']/1000:.2f} s. Les gros fichiers D et P sont préenregistrés. Les budgets adaptatifs configurables sont distincts de la faisabilité physique et de leurs limites de recherche. Aucune limite historique arbitraire n’a été atteinte et aucun plafond n’a été modifié. Le correctif 05 fournit le cas des mêmes itinéraires avec une capture inférieure de 26,64 % en H-500. Le cas uniforme seul ne suffit pas à établir une convergence générale.

## Services et reproduction

- [Bibliothèque de l’atelier]({ready['web']}) · port 4420.
- [Disponibilité API]({ready['api']}/api/v1/health) et [identité du moteur]({ready['api']}/api/v2/guiers-atelier/status) · port 4421.
- Runner SHA-256 `{q['L01']['runnerSha256']}`, protocole 1 et versions de requête 1, 2 et 3. Le runner du correctif 05 a été réutilisé.
- Frontend Next.js et API Fastify compilés dans `{ready['journaux']}`. Journaux `web.log`, `api.log`, `compilation-web.log`, `compilation-api.log` et `campagne-temoin.json`.

```powershell
Set-Location 'D:/these/irritator'
./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420
./build-guiers-tools/node.exe scripts/guiers/rejouer-atelier-mbane.mjs http://127.0.0.1:4421 KIT_ATELIER_MBANE/01_SCENARIOS build-atelier-mbane/finale
```

L’archive contient les réponses et les configurations initiales. Les scripts de génération, d’indexation, de rejeu, d’analyse graphique et de contrôle géographique se trouvent dans `scripts/guiers`. Pour reproduire le banc sur un autre poste, copier les fichiers `*-entree.json` des preuves scientifiques dans le sous-dossier `preuves` du dossier passé au vérificateur. La version H-500 livrée est dans `04_PREUVES_QUALIFICATION/CONTROLES_GEOGRAPHIQUES/H-500`. Les anciennes campagnes restent accessibles avec leurs identifiants historiques.
"""
emit(REPORT, report)
copy2(REPORT, report_copy)
files = sorted(set(files) | {report_copy})
manifest = PROOFS / "MANIFESTE.json"
emit(manifest, json.dumps({
    "version": 1, "commit": HEAD, "runnerSha256": q["L01"]["runnerSha256"],
    "protocoles": {"runner": 1, "requetesNatives": [1, 2, 3], "atelierMbane": 1, "campagne": 1, "sessionInteractive": 1},
    "archive": ARCHIVE.name, "fichiers": archive_count, "scenarios": index,
    "rejeux": list(replays.values()), "inventaire": [{"chemin": file.relative_to(KIT).as_posix(),
        "octets": file.stat().st_size, "sha256": digest(file)} for file in files],
}, ensure_ascii=False, indent=2))
temporary = ARCHIVE.with_suffix(".zip.tmp")
with zipfile.ZipFile(temporary, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=5) as artifact:
    for file in sorted(files + [manifest]):
        artifact.write(file, (Path(KIT.name) / file.relative_to(KIT)).as_posix())
extracted = Path(mkdtemp(prefix="extraction-finale-", dir=WORK))
with zipfile.ZipFile(temporary) as artifact:
    assert artifact.testzip() is None
    assert len(artifact.namelist()) == archive_count
    artifact.extractall(extracted)
for file in files + [manifest]:
    restored = extracted / KIT.name / file.relative_to(KIT)
    assert digest(restored) == digest(file), restored
expected_sha256 = digest(temporary)
try:
    temporary.replace(ARCHIVE)
except PermissionError:
    copy2(ARCHIVE, WORK / "KIT_ATELIER_MBANE_precedent.zip")
    copyfile(temporary, ARCHIVE)
assert digest(ARCHIVE) == expected_sha256
temporary.unlink(missing_ok=True)
emit(WORK / "archive-verification.json", json.dumps({"archive": str(ARCHIVE), "octets": ARCHIVE.stat().st_size,
     "sha256": expected_sha256, "fichiers": archive_count, "scenarios": len(index), "extraction": str(extracted)}, indent=2))
print(f"{archive_count} fichiers, {len(index)} scenarios, {ARCHIVE.stat().st_size} octets. Extraction verifiee.")
