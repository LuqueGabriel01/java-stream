/**
 * Prueba diferencial contra la JVM real: genera TODAS las combinaciones del playground
 * (fuente + hasta 2 piezas intermedias + terminal) y además cadenas de 3 piezas elegidas para
 * probar interacciones delicadas (cortocircuito con flatMap/peek/sorted). Las convierte en código
 * Java con la misma función que usa el visor (toJavaLines), las compila y ejecuta con el JDK, y
 * compara lo que imprime Java con lo que dice el simulador (consola de peek/forEach + resultado).
 *
 * Si no hay JDK en el PATH, se salta en local. En CI es obligatorio.
 */
import { describe, expect, it } from 'vitest';
import { hasJava, requireJava, runCases } from '@/engine/testing/jvm';
import { mismatches, streamCase } from '@/engine/testing/streamCases';
import { intermediateBlocks, sources, terminalBlocks } from './blocks';
import { addBlock, availability, draftKey, elementTypeAtEnd, resultTypeAtEnd, run, type Draft } from './compose';

/** Todos los borradores ejecutables con hasta `depth` piezas intermedias. */
function allDrafts(depth: number): Draft[] {
  const out: Draft[] = [];
  const grow = (d: Draft, left: number) => {
    for (const t of terminalBlocks) if (availability(d, t.id).ok) out.push(addBlock(d, t.id));
    if (left === 0) return;
    for (const b of intermediateBlocks) if (availability(d, b.id).ok) grow(addBlock(d, b.id), left - 1);
  };
  for (const s of sources) grow({ sourceId: s.id, blockIds: [] }, depth);
  return out;
}

/**
 * Cadenas de 3 piezas donde importa el orden exacto de los efectos (peek) con cortocircuito:
 * por ejemplo, desde Java 10 flatMap deja de entregar su stream interno si limit ya no necesita más.
 */
const TRICKY: readonly (readonly [string, ...string[]])[] = [
  ['numbers', 'peek', 'flatmap-dup', 'limit-3', 'to-list'],
  ['numbers', 'flatmap-dup', 'peek', 'limit-3', 'to-list'],
  ['numbers', 'flatmap-dup', 'limit-3', 'peek', 'for-each'],
  ['numbers', 'sorted', 'flatmap-dup', 'limit-3', 'to-list'],
  ['numbers', 'flatmap-dup', 'sorted', 'limit-3', 'to-list'],
  ['numbers', 'peek', 'sorted', 'limit-3', 'to-list'],
  ['numbers', 'flatmap-dup', 'flatmap-dup', 'limit-3', 'reduce-max'],
  ['names', 'peek', 'flatmap-letters', 'limit-3', 'for-each'],
  ['names', 'flatmap-letters', 'peek', 'limit-3', 'to-list'],
  ['names', 'map-length', 'flatmap-dup', 'limit-3', 'reduce-sum'],
  ['names', 'filter-starts-m', 'flatmap-letters', 'sorted', 'to-list'],
  // collect: la excepción de toMap corta la fuente (peek deja de imprimir) y limit corta antes del Collector.
  ['names', 'peek', 'flatmap-letters', 'peek', 'collect-tomap'],
  ['names', 'flatmap-letters', 'limit-3', 'peek', 'collect-tomap'],
  ['names', 'peek', 'sorted', 'limit-3', 'collect-joining'],
  ['numbers', 'flatmap-dup', 'peek', 'limit-3', 'collect-tomap-merge'],
  ['numbers', 'peek', 'sorted-reverse', 'limit-3', 'collect-grouping-mod3'],
];

it.runIf(requireJava)('en CI hay JDK disponible', () => {
  expect(hasJava, 'Instala Java antes de los tests (actions/setup-java)').toBe(true);
});

describe.skipIf(!hasJava)('el simulador coincide con la JVM real', () => {
  it('en todas las combinaciones de hasta 2 piezas intermedias y en las cadenas delicadas', { timeout: 300_000 }, () => {
    const tricky = TRICKY.map(([sourceId, ...ids]) => ids.reduce(addBlock, { sourceId, blockIds: [] } as Draft));
    const drafts = [...allDrafts(2), ...tricky];
    expect(drafts.length).toBeGreaterThan(400); // que de verdad se prueban muchas

    const cases = drafts.map((d) => streamCase(draftKey(d), run(d), elementTypeAtEnd(d), resultTypeAtEnd(d)));

    const jvm = runCases('PlaygroundJvm', cases, ['java.util.*', 'java.util.stream.*']);
    expect(jvm.compileErrors, 'el código Java generado debe compilar').toBe('');
    expect(jvm.runErrors).toBe('');

    const diff = mismatches(cases, jvm.outputs);
    expect(diff, diff.join('\n')).toEqual([]);
  });
});
