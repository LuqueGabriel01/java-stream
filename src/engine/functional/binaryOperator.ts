/**
 * Simulación de `java.util.function.BinaryOperator<T>`:
 *
 *   @FunctionalInterface
 *   public interface BinaryOperator<T> extends BiFunction<T, T, T> {
 *       // heredado: T apply(T t1, T t2);
 *       static <T> BinaryOperator<T> minBy(Comparator<? super T> comparator) { ... }
 *       static <T> BinaryOperator<T> maxBy(Comparator<? super T> comparator) { ... }
 *   }
 *
 * Recibe DOS valores del mismo tipo y devuelve uno de ese mismo tipo. Es lo que
 * recibe `reduce`. Para que `reduce` funcione también en paralelo, la operación
 * debe ser ASOCIATIVA: (a op b) op c == a op (b op c). No hace falta que sea
 * conmutativa (a op b == b op a), porque los streams ordenados respetan el orden.
 * TS puro: sin React ni DOM.
 */

export type BinValue = number | string;
export type BinJavaType = 'Integer' | 'String';

export type BinaryOpExampleId = 'sum' | 'max' | 'concat' | 'subtract';

export interface BinaryOpExample {
  readonly id: BinaryOpExampleId;
  readonly title: string;
  readonly javaType: BinJavaType;
  readonly variable: string;
  readonly implementation: string;
  readonly declaration: string;
  /** Pares de entrada para probar `apply(t1, t2)`. */
  readonly pairs: readonly (readonly [BinValue, BinValue])[];
  /** Tres valores para comprobar la asociatividad. */
  readonly triple: readonly [BinValue, BinValue, BinValue];
  readonly note: string;
  apply(t1: BinValue, t2: BinValue): BinValue;
}

export function formatBin(v: BinValue): string {
  return typeof v === 'string' ? `"${v}"` : String(v);
}

const num = (v: BinValue) => v as number;

function example(base: Omit<BinaryOpExample, 'declaration'>): BinaryOpExample {
  return { ...base, declaration: `BinaryOperator<${base.javaType}> ${base.variable} = ${base.implementation};` };
}

export const binaryOpExamples: Readonly<Record<BinaryOpExampleId, BinaryOpExample>> = {
  sum: example({
    id: 'sum',
    title: 'Sumar',
    javaType: 'Integer',
    variable: 'suma',
    implementation: 'Integer::sum',
    pairs: [
      [3, 4],
      [10, -2],
      [0, 5],
    ],
    triple: [1, 2, 3],
    note: 'Integer::sum encaja porque recibe dos int y devuelve un int: los tres del mismo tipo.',
    apply: (a, b) => num(a) + num(b),
  }),
  max: example({
    id: 'max',
    title: 'Quedarse con el mayor',
    javaType: 'Integer',
    variable: 'mayor',
    implementation: 'Math::max',
    pairs: [
      [3, 7],
      [9, 2],
      [5, 5],
    ],
    triple: [3, 9, 5],
    note: 'No combina los valores: elige uno. Sigue siendo un BinaryOperator porque entra T, T y sale T.',
    apply: (a, b) => Math.max(num(a), num(b)),
  }),
  concat: example({
    id: 'concat',
    title: 'Concatenar',
    javaType: 'String',
    variable: 'unir',
    implementation: '(a, b) -> a + ", " + b',
    pairs: [
      ['Ana', 'Luis'],
      ['Luis', 'Ana'],
    ],
    triple: ['Ana', 'Luis', 'Marta'],
    note: 'El orden de los argumentos importa: ("Ana", "Luis") no da lo mismo que ("Luis", "Ana").',
    apply: (a, b) => `${a}, ${b}`,
  }),
  subtract: example({
    id: 'subtract',
    title: 'Restar',
    javaType: 'Integer',
    variable: 'resta',
    implementation: '(a, b) -> a - b',
    pairs: [
      [10, 3],
      [3, 10],
    ],
    triple: [10, 3, 2],
    note: 'Compila y funciona en secuencial, pero no es asociativa: con reduce en paralelo daría resultados distintos.',
    apply: (a, b) => num(a) - num(b),
  }),
};

export interface Grouping {
  /** p. ej. `resta(resta(10, 3), 2)` */
  readonly code: string;
  /** Pasos intermedios, p. ej. ["resta(10, 3) = 7", "resta(7, 2) = 5"] */
  readonly steps: readonly string[];
  readonly value: BinValue;
}

export interface Associativity {
  /** (a op b) op c — el orden en que lo hace reduce en secuencial. */
  readonly left: Grouping;
  /** a op (b op c) — una agrupación posible en paralelo. */
  readonly right: Grouping;
  readonly associative: boolean;
}

/** Comprueba la asociatividad con los tres valores del ejemplo. */
export function associativity(ex: BinaryOpExample): Associativity {
  const [a, b, c] = ex.triple;
  const f = ex.variable;
  const call = (x: BinValue, y: BinValue) => `${f}(${formatBin(x)}, ${formatBin(y)})`;

  const ab = ex.apply(a, b);
  const leftValue = ex.apply(ab, c);
  const bc = ex.apply(b, c);
  const rightValue = ex.apply(a, bc);

  return {
    left: {
      code: `${f}(${call(a, b)}, ${formatBin(c)})`,
      steps: [`${call(a, b)} = ${formatBin(ab)}`, `${call(ab, c)} = ${formatBin(leftValue)}`],
      value: leftValue,
    },
    right: {
      code: `${f}(${formatBin(a)}, ${call(b, c)})`,
      steps: [`${call(b, c)} = ${formatBin(bc)}`, `${call(a, bc)} = ${formatBin(rightValue)}`],
      value: rightValue,
    },
    associative: leftValue === rightValue,
  };
}

export interface Commutativity {
  readonly ab: BinValue;
  readonly ba: BinValue;
  readonly commutative: boolean;
}

/** Comprueba si op(a, b) == op(b, a) para un par concreto. */
export function commutativity(ex: BinaryOpExample, a: BinValue, b: BinValue): Commutativity {
  const ab = ex.apply(a, b);
  const ba = ex.apply(b, a);
  return { ab, ba, commutative: ab === ba };
}

/** Línea Java de la llamada: `Integer r = suma.apply(3, 4);` */
export function binaryCallCode(ex: BinaryOpExample, a: BinValue, b: BinValue): string {
  return `${ex.javaType} r = ${ex.variable}.apply(${formatBin(a)}, ${formatBin(b)});`;
}
