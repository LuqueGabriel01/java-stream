/**
 * Simulación de `java.util.Comparator<T>`:
 *
 *   @FunctionalInterface
 *   public interface Comparator<T> {
 *       int compare(T o1, T o2);    // < 0: o1 va antes · 0: empate · > 0: o1 va después
 *       default Comparator<T> reversed()                          { return Collections.reverseOrder(this); }
 *       default Comparator<T> thenComparing(Comparator<? super T> other) {
 *           return (c1, c2) -> { int res = compare(c1, c2); return (res != 0) ? res : other.compare(c1, c2); };
 *       }
 *       static <T, U extends Comparable<? super U>> Comparator<T> comparing(Function<? super T, ? extends U> key) {
 *           return (c1, c2) -> key.apply(c1).compareTo(key.apply(c2));
 *       }
 *       static … naturalOrder()  · static … reverseOrder()
 *   }
 *
 * Los resultados son los EXACTOS de Java (no solo el signo): String.compareTo devuelve la diferencia
 * entre caracteres, Integer.compareTo devuelve -1, 0 o 1. Validado contra la JVM en comparator.jvm.test.ts.
 * TS puro: sin React ni DOM.
 */

export interface CompareStep {
  readonly kind: 'key' | 'compare' | 'skip' | 'reverse';
  /** Qué se hace, p. ej. `"Ana".compareTo("Luis")` o `String::length: "Ana" → 3`. */
  readonly code: string;
  /** Resultado de la comparación (solo en kind 'compare'). */
  readonly result?: number;
}

export interface Comparison {
  readonly result: number;
  readonly steps: readonly CompareStep[];
}

export interface SimComparator {
  /** Cómo se escribe en Java. */
  readonly code: string;
  compare(o1: string, o2: string): Comparison;
}

const q = (s: string) => `"${s}"`;

/** `String.compareTo` de Java: diferencia del primer carácter distinto (UTF-16) o de las longitudes. */
export function javaStringCompare(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = a.charCodeAt(i) - b.charCodeAt(i);
    if (d !== 0) return d;
  }
  return a.length - b.length;
}

/** `Integer.compare` / `Integer.compareTo` de Java: -1, 0 o 1. */
export function integerCompare(a: number, b: number): number {
  return a < b ? -1 : a === b ? 0 : 1;
}

export const naturalOrder: SimComparator = {
  code: 'Comparator.naturalOrder()',
  compare(o1, o2) {
    const result = javaStringCompare(o1, o2);
    return { result, steps: [{ kind: 'compare', code: `${q(o1)}.compareTo(${q(o2)})`, result }] };
  },
};

/** `Comparator.reverseOrder()` ≡ `(c1, c2) -> c2.compareTo(c1)`. */
export const reverseOrder: SimComparator = {
  code: 'Comparator.reverseOrder()',
  compare(o1, o2) {
    const result = javaStringCompare(o2, o1);
    return {
      result,
      steps: [
        { kind: 'reverse', code: 'orden inverso: se compara o2 con o1' },
        { kind: 'compare', code: `${q(o2)}.compareTo(${q(o1)})`, result },
      ],
    };
  },
};

/** `Comparator.comparing(key)` con una clave Integer: compara las claves con Integer.compareTo. */
export function comparingInt(keyCode: string, key: (s: string) => number): SimComparator {
  return {
    code: `Comparator.comparing(${keyCode})`,
    compare(o1, o2) {
      const k1 = key(o1);
      const k2 = key(o2);
      const result = integerCompare(k1, k2);
      return {
        result,
        steps: [
          { kind: 'key', code: `${keyCode}: ${q(o1)} → ${k1}` },
          { kind: 'key', code: `${keyCode}: ${q(o2)} → ${k2}` },
          { kind: 'compare', code: `Integer.compare(${k1}, ${k2})`, result },
        ],
      };
    },
  };
}

/** `first.thenComparing(second)`: solo se usa `second` si `first` da empate (0). */
export function thenComparing(first: SimComparator, second: SimComparator): SimComparator {
  return {
    code: `${first.code}.thenComparing(${second.code})`,
    compare(o1, o2) {
      const a = first.compare(o1, o2);
      if (a.result !== 0) {
        return {
          result: a.result,
          steps: [...a.steps, { kind: 'skip', code: `${second.code}: no se evalúa (ya hay ganador)` }],
        };
      }
      const b = second.compare(o1, o2);
      return { result: b.result, steps: [...a.steps, ...b.steps] };
    },
  };
}

/** `c.reversed()` ≡ `(t1, t2) -> c.compare(t2, t1)`. */
export function reversed(c: SimComparator): SimComparator {
  return {
    code: `${c.code}.reversed()`,
    compare(o1, o2) {
      const inner = c.compare(o2, o1);
      return {
        result: inner.result,
        steps: [{ kind: 'reverse', code: 'reversed(): se intercambian o1 y o2' }, ...inner.steps],
      };
    },
  };
}

/** Ordena como `List.sort` / `Stream.sorted` de Java: orden estable (los empates conservan su orden). */
export function sortWith(c: SimComparator, values: readonly string[]): string[] {
  // Array.prototype.sort es estable desde ES2019, igual que el TimSort de Java para objetos.
  return [...values].sort((a, b) => c.compare(a, b).result);
}

export type ComparatorMeaning = 'before' | 'tie' | 'after';

export function meaning(result: number): ComparatorMeaning {
  return result < 0 ? 'before' : result === 0 ? 'tie' : 'after';
}

// ---------- Ejemplos de la lección ----------

const byLength = comparingInt('String::length', (s) => s.length);

export type ComparatorExampleId = 'natural' | 'reverse' | 'length' | 'lengthThenName' | 'longestFirst';

export interface ComparatorExample {
  readonly id: ComparatorExampleId;
  readonly title: string;
  readonly variable: string;
  readonly comparator: SimComparator;
  readonly declaration: string;
  readonly note: string;
}

function example(id: ComparatorExampleId, title: string, variable: string, comparator: SimComparator, note: string): ComparatorExample {
  return { id, title, variable, comparator, note, declaration: `Comparator<String> ${variable} = ${comparator.code};` };
}

export const comparatorExamples: Readonly<Record<ComparatorExampleId, ComparatorExample>> = {
  natural: example(
    'natural',
    'Orden natural',
    'alfabetico',
    naturalOrder,
    'Usa el compareTo de String: compara carácter a carácter. Las mayúsculas van antes que las minúsculas.',
  ),
  reverse: example('reverse', 'Orden inverso', 'inverso', reverseOrder, 'Lo mismo que el orden natural, pero comparando o2 con o1.'),
  length: example(
    'length',
    'Por una clave',
    'porLongitud',
    byLength,
    'comparing extrae una clave de cada elemento (su longitud) y compara las claves.',
  ),
  lengthThenName: example(
    'lengthThenName',
    'Desempate con thenComparing',
    'porLongitudYNombre',
    thenComparing(byLength, naturalOrder),
    'Si las longitudes empatan, desempata por orden alfabético. Si no, el segundo ni se mira.',
  ),
  longestFirst: example(
    'longestFirst',
    'Invertir con reversed',
    'masLargoPrimero',
    reversed(byLength),
    'reversed() intercambia o1 y o2: los más largos van primero.',
  ),
};

/** Pares para probar compare(o1, o2): incluyen empate de longitud y mayúsculas/minúsculas. */
export const COMPARATOR_PAIRS: readonly (readonly [string, string])[] = [
  ['Ana', 'Luis'],
  ['Luis', 'Ana'],
  ['Ana', 'Bea'],
  ['Ana', 'ana'],
];

/** Lista que se ordena en la lección con cada Comparator. */
export const COMPARATOR_LIST: readonly string[] = ['Marta', 'Ana', 'Luis', 'Bea', 'Mo'];
