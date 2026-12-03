import { useEffect, useRef, useState } from 'react';

export const playbackSpeeds = [1, 5, 20, 50] as const;
export type PlaybackSpeed = typeof playbackSpeeds[number];

export function usePlayback(beginDay: number, endDay: number, speed: PlaybackSpeed) {
  const [clock, setClock] = useState({ day: beginDay, phase: 0 });
  const current = useRef(clock);
  const [playing, setPlaying] = useState(false);

  function update(next: typeof clock) {
    current.current = next;
    setClock(next);
  }

  useEffect(() => {
    if (!playing) return;
    let lastUpdate: number | undefined;
    let requestId: number;
    function tick(now: number) {
      lastUpdate ??= now;
      const elapsed = now - lastUpdate;
      // Limit React commits while keeping the clock independent of display refresh rate.
      if (elapsed >= 1000 / 30) {
        lastUpdate = now;
        const delta = Math.min(0.1, elapsed / 1000);
        const day = Math.min(endDay, current.current.day + delta * speed);
        update({ day, phase: current.current.phase + delta });
        if (day === endDay) {
          setPlaying(false);
          return;
        }
      }
      requestId = requestAnimationFrame(tick);
    }
    requestId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(requestId);
  }, [endDay, playing, speed]);

  function seek(day: number) {
    if (!Number.isFinite(day)) return;
    setPlaying(false);
    update({ day: Math.max(beginDay, Math.min(endDay, day)), phase: 0 });
  }

  function toggle() {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (current.current.day >= endDay) update({ day: beginDay, phase: 0 });
    setPlaying(true);
  }

  return { ...clock, playing, seek, toggle, pause: () => setPlaying(false) };
}
