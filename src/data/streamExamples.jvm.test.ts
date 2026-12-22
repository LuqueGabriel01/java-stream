/**
 * Todos los ejemplos del visor (los de cada página) se compilan y ejecutan en la JVM real, y lo que
 * imprime Java se compara con el simulador. Así el código que ve el lector compila de verdad y hace
 * lo que el visor dice que hace. Si no hay JDK, se salta en local; en CI es obligatorio.
 */
import { describe, expect, it } from 'vitest';
import { hasJava, requireJava, runCases } from '@/engine/testing/jvm';
import { mismatches, streamCase } from '@/engine/testing/streamCases';
import { examples } from './streamExamples';

it.runIf(requireJava)('en CI hay JDK disponible', () => {
  expect(hasJava).toBe(true);
});

describe.skipIf(!hasJava)('los ejemplos del visor coinciden con la JVM real', () => {
  it('compilan y producen la misma salida', { timeout: 120_000 }, () => {
    const cases = Object.entries(examples).map(([id, ex]) => streamCase(id, ex.run()));
    const jvm = runCases('ExamplesJvm', cases, ['java.util.*', 'java.util.stream.*']);
    expect(jvm.compileErrors, 'el código de los ejemplos debe compilar').toBe('');
    expect(jvm.runErrors).toBe('');
    const diff = mismatches(cases, jvm.outputs);
    expect(diff, diff.join('\n')).toEqual([]);
  });
});
