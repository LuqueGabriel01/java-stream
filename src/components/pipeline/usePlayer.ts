import { useCallback, useEffect, useState } from 'react';

export const SPEEDS = [
  { label: 'Lenta', ms: 1600 },
  { label: 'Normal', ms: 1000 },
  { label: 'Rápida', ms: 500 },
] as const;

/**
 * Estado del reproductor: solo un índice (`step`) sobre la traza y si está
 * reproduciendo. Toda la lógica de "qué se ve en cada paso" está en el motor.
 */
export function usePlayer(total: number) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState<number>(SPEEDS[1].ms);

  const atEnd = step >= total;

  useEffect(() => {
    if (!playing) return;
    if (atEnd) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setStep((s) => Math.min(s + 1, total)), speedMs);
    return () => window.clearTimeout(id);
  }, [playing, step, atEnd, speedMs, total]);

  const play = useCallback(() => {
    // Si ya terminó, "reproducir" vuelve a empezar.
    if (atEnd) setStep(0);
    setPlaying(true);
  }, [atEnd]);

  const pause = useCallback(() => setPlaying(false), []);
  const toggle = useCallback(() => (playing ? pause() : play()), [playing, pause, play]);

  const next = useCallback(() => {
    setPlaying(false);
    setStep((s) => Math.min(s + 1, total));
  }, [total]);

  const prev = useCallback(() => {
    setPlaying(false);
    setStep((s) => Math.max(s - 1, 0));
  }, []);

  const reset = useCallback(() => {
    setPlaying(false);
    setStep(0);
  }, []);

  return { step, playing, atEnd, speedMs, setSpeedMs, play, pause, toggle, next, prev, reset };
}
