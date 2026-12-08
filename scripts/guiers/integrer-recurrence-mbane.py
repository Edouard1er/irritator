import csv
import hashlib
import json
from pathlib import Path
from shutil import copy2
import sys
from zipfile import ZIP_DEFLATED, ZipFile


root = Path(__file__).resolve().parents[2]
work = Path(sys.argv[1]).resolve()
kit = root / 'KIT_ATELIER_MBANE'
notes = json.loads((work / 'qualification.json').read_text(encoding='utf-8'))
scenarios = kit / '01_SCENARIOS'
index_path = scenarios / 'index.json'
index = {row['id']: row for row in json.loads(index_path.read_text(encoding='utf-8'))}
summary_path = kit / '03_RESULTATS' / 'SYNTHESE_SCENARIOS.csv'
with summary_path.open(encoding='utf-8-sig', newline='') as stream:
    reader = csv.DictReader(stream, delimiter=';')
    summary_fields = reader.fieldnames
    summary = {row['id']: row for row in reader}
replays_path = work / 'rejeux.json'
replays = {row['id']: row for row in json.loads(replays_path.read_text(encoding='utf-8'))} if replays_path.is_file() else {}
campaigns = {id: id for id in ('P02', 'P03', 'P06', 'D01', 'D02', 'D03', 'R00', 'R01', 'R02', 'R03', 'R04', 'R05', 'R06')}
campaigns.update({'REC03': 'P07', 'REC04': 'P08', 'REC05': 'P09', 'P10': 'P10', 'P11': 'P11'})

for witness, id in campaigns.items():
    row = notes.get(witness, {})
    if row.get('status') != 'natif':
        print(f'{id} · calcul actualisé indisponible')
        continue
    source = work / '01_SCENARIOS' / row['file']
    with source.open('rb') as stream:
        assert hashlib.file_digest(stream, 'sha256').hexdigest() == row['sha256']
    target = scenarios / row['file']
    copy2(source, target)
    former = index.get(id, {}).get('file')
    if former and former != row['file']:
        obsolete = scenarios / former
        if obsolete.is_file() and obsolete.resolve().is_relative_to(scenarios.resolve()):
            obsolete.unlink()
    index[id] = {key: row[key] for key in ('name', 'question', 'reference', 'file', 'boats', 'runId')}
    index[id].update(id=id, status='Calcul natif vérifié')
    original_input = work / 'preuves' / f'{witness}-entree.json'
    inputs = json.loads(original_input.read_text(encoding='utf-8'))
    if id != witness:
        copy2(original_input, work / 'preuves' / f'{id}-entree.json')
    summary[id] = {key: row.get(key, '') for key in summary_fields}
    summary[id].update(id=id, qualification='Qualifié', horizon_j=inputs['configuration']['endDay'],
                       pas_observation_j=inputs['target']['sampleStepDay'], pas_physiques=row['physicalSteps'],
                       biomasse_finale_kg=row['finalKg'], capture_kg=row['capturedKg'], Fichier=row['file'],
                       rejeu='ok' if replays.get(id, {}).get('runId') else '')

family_order = 'LPDRTEI'
rows = sorted(index.values(), key=lambda row: (family_order.index(row['id'][0]), row['id']))
index_path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
with summary_path.open('w', encoding='utf-8-sig', newline='') as stream:
    writer = csv.DictWriter(stream, summary_fields, delimiter=';')
    writer.writeheader()
    writer.writerows(summary[row['id']] for row in rows if row['id'] in summary)

capture_notes = {
    'P13_Activites_peche_panneaux_developpes': 'Développer les panneaux et consulter la configuration collective',
    'P14_Activites_peche_panneaux_replies': 'Replier les panneaux depuis la barre de commandes',
    'P15_Bouton_carte_uniquement': 'Repérer le bouton Carte uniquement',
    'P16_Mode_carte_uniquement': 'Observer le lac et le lecteur sans les panneaux',
    'P17_Lecture_simulation_carte_uniquement': 'Suivre la simulation avec le lecteur',
    'P18_Selection_pirogue_carte_uniquement': 'Consulter la fiche d’une pirogue depuis la carte',
    'P19_Restauration_panneaux': 'Afficher les panneaux en retrouvant leurs états précédents',
    'P20_Projection_plein_ecran': 'Projeter la carte et le lecteur en plein écran',
}
inventory = kit / '05_SOURCE_DU_GUIDE' / 'INVENTAIRE_CAPTURES.csv'
with inventory.open(encoding='utf-8-sig', newline='') as stream:
    reader = csv.DictReader(stream, delimiter=';')
    fields = reader.fieldnames
    captures = {row['identifiant']: row for row in reader}
for name, description in capture_notes.items():
    files = [file for folder in work.glob('chromium*') for file in folder.rglob(name + '.png')]
    if not files:
        print(f'{name} · capture indisponible')
        continue
    file = max(files, key=lambda item: item.stat().st_mtime_ns)
    target = kit / '02_CAPTURES' / '02_ACTIVITES_DE_PECHE' / file.name
    copy2(file, target)
    id = name.split('_', 1)[0]
    captures[id] = dict(identifiant=id, fichier=target.name, onglet='Activités de pêche', scenario='P01', jour='',
                        action=description, element=description, legende=description, source='Application · Chromium Desktop',
                        capture=target.relative_to(kit).as_posix(), recadrage='', priorite='Complément')
with inventory.open('w', encoding='utf-8-sig', newline='') as stream:
    writer = csv.DictWriter(stream, fields, delimiter=';')
    writer.writeheader()
    writer.writerows(captures[key] for key in sorted(captures))

proofs = kit / '04_PREUVES_QUALIFICATION' / 'RECURRENCE'
proofs.mkdir(exist_ok=True)
for name in ('qualification.json', 'playwright.json', 'non-regression.json', 'import-34.json', 'memoire-windows.csv', 'memoire-p11.csv',
             'geographie.json', 'rejeux.json', 'empreintes-livraison.json', 'verifier-runner.log', 'tests-api-final.log',
             'lancement-grandes-flottes.log'):
    source = work / name
    if source.is_file():
        copy2(source, proofs / name)
for source in sorted((work / 'preuves').glob('*-entree.json')):
    if source.name.startswith('REC') or source.name.removesuffix('-entree.json') in campaigns.values():
        copy2(source, proofs / source.name)
for name in ('D-histoire-commune.json', 'REC13-refus-budget.json', 'REC07-report.json', 'REC14-journal.json',
             'P11-refus-economie-historique.json'):
    source = work / 'preuves' / name
    if source.is_file():
        copy2(source, proofs / source.name)
copy2(root / 'QUALIFICATION_FINALE_ATELIER_MBANE.md', proofs)

archive_path = root / 'KIT_ATELIER_MBANE.zip'
temporary = archive_path.with_suffix('.nouveau.zip')
folders = tuple(f'0{i}_' for i in range(1, 6))
files = sorted(path for path in kit.rglob('*') if path.is_file() and
               (path.name == '00_LISEZ_MOI.md' or path.relative_to(kit).parts[0].startswith(folders)))
with ZipFile(temporary, 'w', compression=ZIP_DEFLATED) as archive:
    for path in files:
        archive.write(path, (Path(kit.name) / path.relative_to(kit)).as_posix())
with ZipFile(temporary) as archive:
    assert archive.testzip() is None
    assert len(archive.namelist()) == len(files)
temporary.replace(archive_path)
print(f'{len(rows)} scénarios et {len(files)} fichiers dans le ZIP')
