import { expect, test } from 'vitest';
import { signedProductionColor } from '@/lib/graph-lab/guiers-archive';
import { guiersZeroColor } from '@/lib/graph-lab/guiers-display';

test('la production signée distingue valeurs positives, négatives, nulles et absentes', () => {
  expect(signedProductionColor(2e-11, 2e-11)).toBe('hsl(308 60% 36%)');
  expect(signedProductionColor(-2e-11, 2e-11)).toBe('hsl(220 60% 36%)');
  expect(signedProductionColor(0, 2e-11)).toBe(guiersZeroColor);
  expect(signedProductionColor(undefined, 2e-11)).toBeUndefined();
});
