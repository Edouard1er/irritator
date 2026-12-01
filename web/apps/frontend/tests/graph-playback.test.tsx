import { StrictMode, type ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { usePlayback } from '@/lib/graph-lab/use-playback';

afterEach(() => vi.unstubAllGlobals());

it('gère une seule animation, le delta, la pause, le scrubber, la fin et le démontage', () => {
  const callbacks = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    callbacks.set(++id, fn);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (requestId: number) => callbacks.delete(requestId));
  function paint(timestamp: number) {
    const pending = [...callbacks.values()];
    callbacks.clear();
    act(() => pending.forEach(fn => fn(timestamp)));
  }
  const wrapper = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>;
  const { result, unmount } = renderHook(() => usePlayback(0, 12, 50), { wrapper });
  expect(callbacks.size).toBe(0);
  act(() => result.current.toggle());
  expect(callbacks.size).toBe(1);
  paint(0);
  paint(20);
  expect(result.current.day).toBe(0);
  paint(40);
  expect(result.current.day).toBe(2);
  expect(callbacks.size).toBe(1);
  act(() => result.current.toggle());
  expect(callbacks.size).toBe(0);
  paint(100);
  expect(result.current.day).toBe(2);

  act(() => result.current.toggle());
  act(() => result.current.seek(11.5));
  expect(callbacks.size).toBe(0);
  expect(result.current.day).toBe(11.5);
  expect(result.current.playing).toBe(false);
  act(() => result.current.toggle());
  paint(110);
  paint(150);
  expect(result.current.day).toBe(12);
  expect(result.current.playing).toBe(false);
  expect(callbacks.size).toBe(0);

  act(() => result.current.toggle());
  expect(result.current.day).toBe(0);
  expect(callbacks.size).toBe(1);
  unmount();
  expect(callbacks.size).toBe(0);
});
