/**
 * Simulación de `java.util.function.Function<T, R>`:
 *
 *   @FunctionalInterface
 *   public interface Function<T, R> {
 *       R apply(T t);
 *       default <V> Function<T, V> andThen(Function<? super R, ? extends V> after) { return t -> after.apply(apply(t)); }
 *       default <V> Function<V, R> compose(Function<? super V, ? extends T> before) { return v -> apply(before.apply(v)); }
 *       static <T> Function<T, T> identity() { return t -> t; }
 *   }
 *
 * Claves que enseña la lección:
 *  - El tipo de salida puede ser distinto del de entrada (String → Integer).
 *  - `f.andThen(g)` aplica f y LUEGO g;  `f.compose(g)` aplica g ANTES que f.
 *  - Al encadenar, la salida de una debe encajar con la entrada de la siguiente
 *    (en Java lo comprueba el compilador; aquí, el simulador).
 * TS puro: sin React ni DOM.
 */

export type FnValue = number | string | boolean;
/** Tipos Java que maneja el simulador. */
export type JavaType = 'String' | 'Integer' | 'Boolean';

export interface ApplyStep {
  /** p. ej. `doble.apply(3)` */
  readonly code: string;
  /** Nombre de la función básica aplicada. */
  readonly fn: string;
  readonly input: FnValue;
  readonly output: FnValue;
}

export interface Application {
  readonly result: FnValue;
  /** Funciones básicas aplicadas, en el orden REAL de ejecución. */
  readonly steps: readonly ApplyStep[];
}

export interface SimFunction {
  /** Cómo se escribe en Java: `doble`, `doble.andThen(masUno)`… */
  readonly code: string;
  readonly inType: JavaType;
  readonly outType: JavaType;
  apply(t: FnValue): Application;
}

export function formatFnValue(v: FnValue): string {
  return typeof v === 'string' ? `"${v}"` : String(v);
}

/** Función básica con nombre (una variable Java que guarda una lambda o referencia a método). */
export function fn(name: string, inType: JavaType, outType: JavaType, impl: (t: FnValue) => FnValue): SimFunction {
  return {
    code: name,
    inType,
    outType,
    apply(t) {
      const output = impl(t);
      return { result: output, steps: [{ code: `${name}.apply(${formatFnValue(t)})`, fn: name, input: t, output }] };
    },
  };
}

function assertCompatible(producer: SimFunction, consumer: SimFunction, method: string): void {
  if (producer.outType !== consumer.inType) {
    throw new TypeError(
      `incompatible types en ${method}: ${producer.code} devuelve ${producer.outType} pero ${consumer.code} espera ${consumer.inType}`,
    );
  }
}

/** `f.andThen(g)` ≡ `t -> g.apply(f.apply(t))`: primero f, luego g. */
export function andThen(f: SimFunction, g: SimFunction): SimFunction {
  assertCompatible(f, g, 'andThen');
  return {
    code: `${f.code}.andThen(${g.code})`,
    inType: f.inType,
    outType: g.outType,
    apply(t) {
      const first = f.apply(t);
      const second = g.apply(first.result);
      return { result: second.result, steps: [...first.steps, ...second.steps] };
    },
  };
}

/** `f.compose(g)` ≡ `v -> f.apply(g.apply(v))`: primero g, luego f. */
export function compose(f: SimFunction, g: SimFunction): SimFunction {
  assertCompatible(g, f, 'compose');
  return {
    code: `${f.code}.compose(${g.code})`,
    inType: g.inType,
    outType: f.outType,
    apply(v) {
      const first = g.apply(v);
      const second = f.apply(first.result);
      return { result: second.result, steps: [...first.steps, ...second.steps] };
    },
  };
}

/** `Function.identity()`: devuelve lo mismo que recibe. */
export function identity(type: JavaType): SimFunction {
  return fn('Function.identity()', type, type, (t) => t);
}

// ---------- Ejemplos de la lección ----------

export const longitud = fn('longitud', 'String', 'Integer', (s) => String(s).length);
export const doble = fn('doble', 'Integer', 'Integer', (n) => (n as number) * 2);
export const masUno = fn('masUno', 'Integer', 'Integer', (n) => (n as number) + 1);
export const esPar = fn('esPar', 'Integer', 'Boolean', (n) => (n as number) % 2 === 0);

const DECL = {
  longitud: 'Function<String, Integer> longitud = String::length;',
  doble: 'Function<Integer, Integer> doble = n -> n * 2;',
  masUno: 'Function<Integer, Integer> masUno = n -> n + 1;',
  esPar: 'Function<Integer, Boolean> esPar = n -> n % 2 == 0;',
};

export type FunctionExampleId = 'length' | 'andThen' | 'compose' | 'types';

export interface FunctionExample {
  readonly id: FunctionExampleId;
  readonly title: string;
  readonly setup: readonly string[];
  readonly variable: string;
  readonly implementation: string;
  readonly declaration: string;
  readonly inputs: readonly FnValue[];
  readonly note: string;
  readonly fn: SimFunction;
}

function example(
  base: Omit<FunctionExample, 'declaration' | 'implementation'>,
  implementation: string,
): FunctionExample {
  const { inType, outType } = base.fn;
  return {
    ...base,
    implementation,
    declaration: `Function<${inType}, ${outType}> ${base.variable} = ${implementation};`,
  };
}

export const functionExamples: Readonly<Record<FunctionExampleId, FunctionExample>> = {
  length: example(
    {
      id: 'length',
      title: 'Cambia el tipo',
      setup: [],
      variable: 'longitud',
      inputs: ['Ana', 'Marta', ''],
      note: 'Entra un String y sale un Integer: T y R no tienen por qué ser del mismo tipo.',
      fn: longitud,
    },
    'String::length',
  ),
  andThen: example(
    {
      id: 'andThen',
      title: 'Encadenar con andThen',
      setup: [DECL.doble, DECL.masUno],
      variable: 'dobleLuegoMasUno',
      inputs: [3, 5, 10],
      note: 'f.andThen(g): primero se aplica f (doble) y al resultado se le aplica g (masUno). Se lee en el orden en que ocurre.',
      fn: andThen(doble, masUno),
    },
    'doble.andThen(masUno)',
  ),
  compose: example(
    {
      id: 'compose',
      title: 'Encadenar con compose',
      setup: [DECL.doble, DECL.masUno],
      variable: 'masUnoLuegoDoble',
      inputs: [3, 5, 10],
      note: 'f.compose(g): primero se aplica g (masUno) y después f (doble). Es el orden inverso a como se escribe.',
      fn: compose(doble, masUno),
    },
    'doble.compose(masUno)',
  ),
  types: example(
    {
      id: 'types',
      title: 'Encadenar tipos',
      setup: [DECL.longitud, DECL.esPar],
      variable: 'longitudPar',
      inputs: ['Ana', 'Luis', 'Marta'],
      note: 'String → Integer → Boolean. Cada función recibe exactamente lo que devuelve la anterior.',
      fn: andThen(longitud, esPar),
    },
    'longitud.andThen(esPar)',
  ),
};

/** Línea Java de la llamada: `Integer r = longitud.apply("Ana");` */
export function applyCallCode(example: FunctionExample, input: FnValue): string {
  return `${example.fn.outType} r = ${example.variable}.apply(${formatFnValue(input)});`;
}
