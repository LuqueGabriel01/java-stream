/**
 * Prueba diferencial del orden de HashMap contra la JVM real: muchos conjuntos de claves
 * (colisiones, negativos, Strings, más de 12 y de 24 claves para forzar resize) con groupingBy,
 * groupingBy + counting, toMap y toMap con merge. Lo que imprime Java tiene que coincidir carácter
 * a carácter con el simulador. Si no hay JDK, se salta en local; en CI es obligatorio.
 */
import { describe, expect, it } from 'vitest';
import { hasJava, requireJava, runCases } from '@/engine/testing/jvm';
import { mismatches, streamCase } from '@/engine/testing/streamCases';
import { SimStream } from '@/engine/stream/simulation/stream';
import type { SimCollector, Value } from '@/engine/stream/simulation/types';
import { Collectors } from './collectors';

/** Generador pseudoaleatorio con semilla: los casos son siempre los mismos. */
function random(seed: number) {
  let s = seed;
  return (max: number) => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s % max;
  };
}

// Solo ASCII: la consola de Windows cambia la codificación de los acentos al leer la salida de Java.
const NAMES = ['Ana', 'Luis', 'Marta', 'Mo', 'Bea', 'Eva', 'Juan', 'Pilar', 'Sol', 'Teo', 'Iker', 'Lucas', 'Aa', 'BB'];

function sources(): { label: string; values: Value[] }[] {
  const rnd = random(42);
  const out: { label: string; values: Value[] }[] = [
    { label: 'colisiones', values: [1, 17, 33, 2, 18, 49, 65, 81, 97, 113, 129] },
    // 9 colisiones: la tabla crece hasta 64 sin llegar a convertir la cubeta en árbol (no simulado).
    { label: 'muchas en una cubeta', values: Array.from({ length: 9 }, (_, i) => i * 64) },
    { label: 'negativos', values: [-1, -17, 5, -100000, 65536, 131072, 7] },
    { label: 'nombres', values: NAMES },
    { label: '"Aa" y "BB" tienen el mismo hashCode', values: ['BB', 'Aa', 'Aa', 'BB'] },
  ];
  for (let c = 0; c < 25; c++) {
    const n = 5 + rnd(40);
    out.push({ label: `números ${c}`, values: Array.from({ length: n }, () => rnd(200) - 50) });
    out.push({ label: `textos ${c}`, values: Array.from({ length: n }, () => NAMES[rnd(NAMES.length)]! + rnd(30)) });
  }
  return out;
}

const identity = (v: Value) => v;
const sum = { code: '(a, b) -> a + b', fn: (a: Value, b: Value) => (typeof a === 'number' ? a + (b as number) : `${a}${b}`) };

function collectors(): { label: string; collector: SimCollector; unique?: boolean }[] {
  return [
    { label: 'groupingBy', collector: Collectors.groupingBy('x -> x', identity) },
    { label: 'groupingBy + counting', collector: Collectors.groupingBy('x -> x', identity, 'counting') },
    { label: 'toMap', collector: Collectors.toMap('x -> x', identity, 'x -> x', identity), unique: true },
    { label: 'toMap con merge', collector: Collectors.toMap('x -> x', identity, 'x -> x', identity, sum) },
  ];
}

it.runIf(requireJava)('en CI hay JDK disponible', () => {
  expect(hasJava).toBe(true);
});

describe.skipIf(!hasJava)('el orden de HashMap coincide con la JVM real', () => {
  it('groupingBy y toMap con cientos de conjuntos de claves', { timeout: 120_000 }, () => {
    const cases = sources().flatMap(({ label, values }) =>
      collectors().map(({ label: c, collector, unique }) => {
        // toMap sin merge con claves repetidas lanza excepción: se prueba también, pero con pocas.
        const data = unique ? [...new Set(values)] : values;
        return streamCase(`${c} · ${label}`, SimStream.of(...data).collect(collector));
      }),
    );
    const jvm = runCases('HashMapJvm', cases, ['java.util.*', 'java.util.stream.*']);
    expect(jvm.compileErrors).toBe('');
    expect(jvm.runErrors).toBe('');
    const diff = mismatches(cases, jvm.outputs);
    expect(diff, diff.join('\n')).toEqual([]);
  });
});
