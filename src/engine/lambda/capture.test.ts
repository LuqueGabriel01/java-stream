import { describe, expect, it } from 'vitest';
import { CAPTURE_ERROR, captureScenarios } from './capture';

describe('variables capturadas', () => {
  it('los que no compilan muestran el error real de javac y una alternativa', () => {
    for (const s of captureScenarios.filter((c) => !c.compiles)) {
      expect(s.error, s.id).toBe(CAPTURE_ERROR);
      expect(s.fix, s.id).toBeTruthy();
    }
  });

  it('hay al menos un caso que sí compila', () => {
    expect(captureScenarios.some((s) => s.compiles)).toBe(true);
  });
});
