import { describe, expect, it } from 'vitest';
import { coupledMapScales } from '@/lib/graph-lab/guiers-coupled-display';
import {
  formatGuiersNumber, guiersColor, guiersDateLabel, guiersInvalidColor, guiersPalettes, guiersZeroColor,
} from '@/lib/graph-lab/guiers-display';
import type { CoupledResult } from '../../../packages/contracts/guiers-coupled';

describe('format des observations de Guiers', () => {
  it.each([
    [3493.759238073, '3\u202f493,76'],
    [220.122207973, '220,12'],
    [15.872602341, '15,87'],
    [4.08474, '4,08'],
    [3.125, '3,13'],
    [2.25477, '2,25'],
    [11.36776, '11,37'],
    [0, '0,00'],
    [-0, '0,00'],
    [0.01, '0,01'],
    [0.001, '1,00 × 10⁻³'],
    [0.0001, '1,00 × 10⁻⁴'],
    [0.0000000042567, '4,26 × 10⁻⁹'],
    [0.00000000000137, '1,37 × 10⁻¹²'],
    [-0.000556481, '−5,56 × 10⁻⁴'],
    [-4.25e12, '−4,25 × 10¹²'],
    [1e9, '1,00 × 10⁹'],
    [Number.MIN_VALUE, '5,00 × 10⁻³²⁴'],
    [Infinity, '+∞ (non fini)'],
    [-Infinity, '−∞ (non fini)'],
    [NaN, 'Invalide'],
    [undefined, 'Indisponible'],
    [null, 'Indisponible'],
  ])('restitue %s sous la forme %s', (value, label) => {
    expect(formatGuiersNumber(value)).toBe(label);
  });

  it('affiche les comptages comme des entiers et rejette la conversion implicite des identifiants', () => {
    for (const count of [449, 679, 10]) expect(formatGuiersNumber(count, 'count')).toBe(String(count));
    expect(formatGuiersNumber(1.25, 'count')).toBe('Invalide');
    expect(formatGuiersNumber('C0083')).toBe('Invalide');
    expect(formatGuiersNumber('0005')).toBe('Invalide');
  });

  it('distingue deux événements sous la minute et deux dates sous la seconde', () => {
    const first = 6 / 24;
    const second = first + 12 / 86400;
    const third = first + 0.1 / 86400;
    expect(guiersDateLabel(first, [second])).toBe('Jour 1 · 06 h 00 min 00 s');
    expect(guiersDateLabel(second, [first])).toBe('Jour 1 · 06 h 00 min 12 s');
    expect(guiersDateLabel(third, [first])).toContain(`(${third} j)`);
    expect(guiersDateLabel(100.5, [])).toBe('Jour 101 · 12 h 00');
  });
});

describe('couleurs des polygones de Guiers', () => {
  it('sépare zéro, valeurs manquantes, anomalies et valeurs positives, y compris sur une plage constante', () => {
    const zeros = { minPositive: undefined, max: 0 };
    const uniform = { minPositive: 5, max: 5 };
    const variable = { minPositive: 1e-14, max: 20 };
    expect(guiersColor(0, zeros, 'density')).toBe(guiersZeroColor);
    expect(guiersColor(5, uniform, 'density')).toBe(guiersPalettes.density[3]);
    expect(guiersColor(1e-14, variable, 'density')).toBe('#fff1f0');
    expect(guiersColor(20, variable, 'density')).toBe('#a70f1b');
    expect(guiersColor(undefined, zeros, 'density')).toBeUndefined();
    expect(guiersColor(2, undefined, 'density')).toBeUndefined();
    for (const value of [-1, -1e-14, NaN, Infinity]) expect(guiersColor(value, variable, 'density')).toBe(guiersInvalidColor);
    expect(guiersColor(1, { minPositive: 10, max: 1 }, 'density')).toBe(guiersInvalidColor);
    expect(new Set(Object.keys(guiersPalettes).map(metric => guiersColor(5, uniform, metric as keyof typeof guiersPalettes))).size).toBe(5);
  });

  it('combine toutes les dates et tous les scénarios, sans transformation des entrées', () => {
    function run(densities: number[], captures: number[], flux: number[]) {
      return {
        cells: [{ id: 'C0000' }], shares: [{ cell: 0 }, { cell: 0 }],
        series: {
          dates: [0, 1], cells: densities.flatMap(value => [1, value, 0, 0, 0, 0]),
          shares: captures.flatMap(value => [0, 0, value]), flux,
        },
      } as CoupledResult;
    }
    const runs = [run([1, 21], [0.01, 0.02, 0.03, 0.04], [0, -3]), run([20, 2], [6, 3, 0.25, 0.25], [2, 0])];
    const copy = structuredClone(runs);
    const { scales, fluxMaximum } = coupledMapScales(runs);
    expect(scales.density).toEqual({ minPositive: 1, max: 21 });
    expect(scales.capture).toEqual({ minPositive: 0.03, max: 9 });
    expect(scales.effort).toEqual({ minPositive: undefined, max: 0 });
    expect(fluxMaximum).toBe(3);
    expect(runs).toEqual(copy);
  });
});
