import { fireEvent, render, renderHook, screen, within, act } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { adjacentDates, configurationChanged, observationDates, playbackRateLabel, playbackRates, validHorizon } from '@/lib/graph-lab/atelier-time';
import { coupledTimeline } from '@/lib/graph-lab/guiers-coupled-display';
import { usePlayback } from '@/lib/graph-lab/use-playback';
import { PlaybackControls } from '@/components/graph-lab/playback-controls';
import { GuiersReserveControls, useGuiersReserves, useReserveView } from '@/components/graph-lab/guiers-reserves';
import { GuiersIndicators } from '@/components/graph-lab/guiers-native-readings';
import { guiersRequest, prepareGuiersReference } from '@/lib/graph-lab/guiers-native';
import type { CoupledResult } from '../../../packages/contracts/guiers-coupled';
import pure from '../public/geography/guiers-native-pure.json';
import { readFileSync } from 'node:fs';

const reference = prepareGuiersReference(JSON.parse(readFileSync('public/geography/guiers-native-parts.geojson', 'utf8')), pure);

it('11A-T01 valide les bornes et transmet la grille demandée', () => {
  for (const value of ['', '0', '101', '1.5', 'NaN', 'Infinity']) expect(validHorizon(value, 1, 100, true)).toBe(false);
  expect(validHorizon('1', 1, 100, true)).toBe(true);
  expect(validHorizon('100', 1, 100, true)).toBe(true);
  expect(validHorizon('7.625', 1e-6, 100)).toBe(true);
  expect(guiersRequest(reference, 0.5, false, 31).simulation).toMatchObject({ endDay: 31, sampleStepDay: 0.5 });
  expect(guiersRequest(reference, 1)).toEqual(reference.request);
});

it('11A-T02 et T03 convertit les unités, étiquette les vitesses et préserve les valeurs historiques', () => {
  expect(playbackRateLabel(5, 5, 1440)).toBe('×1 · 1 s réelle = 5 j simulés');
  expect(playbackRateLabel(30, 60, 1)).toBe('×0,5 · 1 s réelle = 30 min simulées');
  expect(playbackRateLabel(120, 60, 1)).toBe('×2 · 1 s réelle = 2 h simulées');
  expect(playbackRates(30, [10, 120])).toEqual([7.5, 10, 15, 30, 60, 120, 150]);
});

it('11A-T04 conserve bornes et événements exacts en consultation espacée', () => {
  const transfer = 0.700001;
  const physical = { series: { dates: [0, 0.25, 0.5, 1, 2, 2.125, 2.5] }, activity: {
    endDay: 2.5, boats: [], events: [{ day: 0.356, kind: 'deploy' }],
    reserves: { configuration: { reserves: [{ startDay: 0.75, endDay: 2.125, name: 'R' }] } },
  }, recovery: { transfers: [{ day: transfer }] } } as unknown as CoupledResult;
  expect(coupledTimeline(physical, 2).dates).toEqual([0, 0.356, transfer, 0.75, 2, 2.125, 2.5]);
  expect(adjacentDates(coupledTimeline(physical, 2).dates, transfer)).toEqual({ previous: 0.356, next: 0.75 });
  expect(observationDates(0, 2.125, 1)).toEqual([0, 1, 2, 2.125]);
});

it('11A-T05 arrête la lecture à la fin et permet de recommencer', () => {
  const { result } = renderHook(() => usePlayback(0, 7, 5));
  act(() => result.current.seek(9));
  expect(result.current).toMatchObject({ day: 7, playing: false });
  act(() => result.current.toggle());
  expect(result.current).toMatchObject({ day: 0, playing: true });
  act(() => result.current.seek(3));
  act(() => result.current.toggle());
  expect(result.current).toMatchObject({ day: 3, playing: true });
  act(() => result.current.restart());
  expect(result.current).toMatchObject({ day: 0, playing: true });
});

it('11A-T05 change de vitesse sans saut et s’arrête exactement sur la dernière date', () => {
  let frame: FrameRequestCallback;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  try {
    const { result, rerender } = renderHook(({ speed }) => usePlayback(0, 0.4, speed), { initialProps: { speed: 2 } });
    act(() => result.current.toggle());
    act(() => frame(0));
    act(() => frame(100));
    expect(result.current.day).toBe(0.2);
    rerender({ speed: 1 });
    expect(result.current.day).toBe(0.2);
    act(() => frame(100));
    act(() => frame(200));
    expect(result.current.day).toBeCloseTo(0.3, 12);
    act(() => frame(300));
    expect(result.current).toMatchObject({ day: 0.4, playing: false });
  } finally {
    vi.unstubAllGlobals();
  }
});

it('11A-T06 à T08 traite les raccourcis sur le lecteur focalisé et exclut la saisie', () => {
  const a = { day: 1, playing: false, seek: vi.fn(), toggle: vi.fn(), restart: vi.fn() };
  const b = { ...a, seek: vi.fn(), toggle: vi.fn(), restart: vi.fn() };
  const change = vi.fn();
  render(<><PlaybackControls clock={a} label="Écologie" end={4} dates={[0, 1, 2, 4]} speed={1} nominal={1} onSpeed={change}>
    <input aria-label="Nombre" type="number" /><input aria-label="Texte" /><textarea aria-label="Note" />
    <div contentEditable suppressContentEditableWarning>Nom modifiable</div>
  </PlaybackControls><PlaybackControls clock={b} label="Pêche" end={7} dates={[0, 1, 7]} speed={1} nominal={1} onSpeed={vi.fn()} /></>);
  const ecology = screen.getByRole('region', { name: 'Écologie' });
  const fishing = screen.getByRole('region', { name: 'Pêche' });
  ecology.focus();
  fireEvent.keyDown(document.activeElement!, { key: ' ' });
  expect(a.toggle).toHaveBeenCalledTimes(1);
  expect(b.toggle).not.toHaveBeenCalled();
  for (const [key, day] of [['ArrowRight', 2], ['ArrowLeft', 0], ['End', 4], ['Home', 0], ['S', 0]] as const) {
    fireEvent.keyDown(ecology, { key });
    expect(a.seek).toHaveBeenLastCalledWith(day);
  }
  fireEvent.keyDown(ecology, { key: 'R' });
  expect(a.restart).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(ecology, { key: '+' });
  fireEvent.keyDown(ecology, { key: '-' });
  expect(change.mock.calls).toEqual([[2], [0.5]]);
  const fields = [...within(ecology).getAllByRole('textbox'), within(ecology).getByRole('spinbutton'),
    within(ecology).getByRole('combobox'), within(ecology).getByText('Nom modifiable'), within(ecology).getByRole('button', { name: 'Lecture' })];
  fields.forEach(field => fireEvent.keyDown(field, { key: ' ' }));
  fireEvent.keyDown(ecology, { key: ' ', ctrlKey: true });
  expect(a.toggle).toHaveBeenCalledTimes(1);
  fishing.focus();
  fireEvent.keyDown(document.activeElement!, { key: ' ' });
  expect(b.toggle).toHaveBeenCalledTimes(1);
  expect(a.toggle).toHaveBeenCalledTimes(1);
});

it('11A-T09 et T10 édite les 449 populations du contrat avant validation explicite', () => {
  function Editor() {
    const editor = useGuiersReserves();
    const view = useReserveView(editor, undefined, false);
    return <><GuiersReserveControls editor={editor} view={view} reference={reference} hasResult={false} />
      <output data-testid="saved">{JSON.stringify(editor.configuration?.reserves[0]?.cellIds ?? [])}</output></>;
  }
  render(<Editor />);
  fireEvent.click(screen.getByText('Gestion des réserves', { exact: false }));
  fireEvent.click(screen.getByRole('button', { name: 'Créer une réserve' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sélectionner tout le lac' }));
  expect(screen.getByText('449 population(s) sélectionnée(s)')).toBeVisible();
  expect(screen.getByTestId('saved')).toHaveTextContent('[]');
  fireEvent.click(screen.getByRole('button', { name: 'Effacer la sélection' }));
  expect(screen.getByText('0 population(s) sélectionnée(s)')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Sélectionner tout le lac' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Nom de la réserve' }), { target: { value: 'Lac' } });
  fireEvent.click(screen.getByRole('button', { name: 'Valider la réserve' }));
  expect(JSON.parse(screen.getByTestId('saved').textContent!)).toEqual(reference.cells.map(cell => cell.id));
});

it('11A-T11 distingue la configuration calculée du brouillon', () => {
  expect(configurationChanged(undefined, '[30,1]')).toBe(false);
  expect(configurationChanged('[7,0.25]', '[7,0.25]')).toBe(false);
  expect(configurationChanged('[7,0.25]', '[30,1]')).toBe(true);
});

it('11A-T12 identifie les 449 populations du résultat et conserve la provenance native', () => {
  render(<GuiersIndicators reference={reference} />);
  expect(screen.getByText('Populations écologiques simulées').nextElementSibling).toHaveTextContent('449');
  expect(screen.getByText('Densité observée minimale')).toBeVisible();
  expect(screen.queryByText('Cellules aquatiques')).toBeNull();
});
