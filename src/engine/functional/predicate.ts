/**
 * Simulación de `java.util.function.Predicate<T>`:
 *
 *   @FunctionalInterface
 *   public interface Predicate<T> {
 *       boolean test(T t);
 *       default Predicate<T> and(Predicate<? super T> other)  { return t -> test(t) && other.test(t); }
 *       default Predicate<T> or(Predicate<? super T> other)   { return t -> test(t) || other.test(t); }
 *       default Predicate<T> negate()                         { return t -> !test(t); }
 *       static <T> Predicate<T> not(Predicate<? super T> target) { ... }   // Java 11
 *   }
 *
 * `and` y `or` usan && y ||, así que tienen CORTOCIRCUITO: si el primero ya
 * decide el resultado, el segundo no se ejecuta. El simulador registra cada
 * evaluación (y cada una que se salta) para poder enseñarlo.
 * TS puro: sin React ni DOM.
 */

export type StepOutcome = boolean | 'skipped';

export interface EvalStep {
  /** Qué se evalúa, p. ej. `largo.test("Ana")` o `!true`. */
  readonly code: string;
  readonly kind: 'test' | 'negate';
  /** Resultado, o 'skipped' si el cortocircuito evitó evaluarlo. */
  readonly outcome: StepOutcome;
}

export interface Evaluation {
  readonly result: boolean;
  readonly steps: readonly EvalStep[];
}

/** Un predicado simulado y componible. */
export interface SimPredicate {
  /** Cómo se escribe en Java: `largo`, `largo.and(empiezaPorM)`… */
  readonly code: string;
  evaluate(t: string): Evaluation;
  /** Predicados básicos que contiene (para marcarlos como "no evaluados"). */
  leaves(): readonly string[];
}

const quote = (s: string) => `"${s}"`;

/** Predicado básico con nombre (una variable Java que guarda una lambda). */
export function leaf(name: string, fn: (t: string) => boolean): SimPredicate {
  return {
    code: name,
    evaluate(t) {
      const result = fn(t);
      return { result, steps: [{ code: `${name}.test(${quote(t)})`, kind: 'test', outcome: result }] };
    },
    leaves: () => [name],
  };
}

/** Marca como saltados todos los predicados básicos de `p` para la entrada `t`. */
function skipped(p: SimPredicate, t: string): EvalStep[] {
  return p.leaves().map((name) => ({ code: `${name}.test(${quote(t)})`, kind: 'test', outcome: 'skipped' }));
}

/** `a.and(b)` ≡ `t -> a.test(t) && b.test(t)` */
export function and(a: SimPredicate, b: SimPredicate): SimPredicate {
  return {
    code: `${a.code}.and(${b.code})`,
    evaluate(t) {
      const first = a.evaluate(t);
      if (!first.result) return { result: false, steps: [...first.steps, ...skipped(b, t)] };
      const second = b.evaluate(t);
      return { result: second.result, steps: [...first.steps, ...second.steps] };
    },
    leaves: () => [...a.leaves(), ...b.leaves()],
  };
}

/** `a.or(b)` ≡ `t -> a.test(t) || b.test(t)` */
export function or(a: SimPredicate, b: SimPredicate): SimPredicate {
  return {
    code: `${a.code}.or(${b.code})`,
    evaluate(t) {
      const first = a.evaluate(t);
      if (first.result) return { result: true, steps: [...first.steps, ...skipped(b, t)] };
      const second = b.evaluate(t);
      return { result: second.result, steps: [...first.steps, ...second.steps] };
    },
    leaves: () => [...a.leaves(), ...b.leaves()],
  };
}

/** `a.negate()` ≡ `t -> !a.test(t)` */
export function negate(a: SimPredicate): SimPredicate {
  return {
    code: `${a.code}.negate()`,
    evaluate(t) {
      const inner = a.evaluate(t);
      return {
        result: !inner.result,
        steps: [...inner.steps, { code: `!${inner.result}`, kind: 'negate', outcome: !inner.result }],
      };
    },
    leaves: () => a.leaves(),
  };
}

// ---------- Ejemplos de la lección ----------

export const largo = leaf('largo', (s) => s.length > 3);
export const empiezaPorM = leaf('empiezaPorM', (s) => s.startsWith('M'));

const LARGO_DECL = 'Predicate<String> largo = s -> s.length() > 3;';
const EMPIEZA_DECL = 'Predicate<String> empiezaPorM = s -> s.startsWith("M");';

/** Valores que se pueden probar: cubren todas las combinaciones de largo × empiezaPorM. */
export const PREDICATE_INPUTS: readonly string[] = ['Ana', 'Luis', 'Marta', 'Mo'];

export type PredicateExampleId = 'lambda' | 'and' | 'or' | 'negate';

export interface PredicateExample {
  readonly id: PredicateExampleId;
  readonly title: string;
  readonly setup: readonly string[];
  readonly variable: string;
  /** Lado derecho de la declaración. */
  readonly implementation: string;
  readonly declaration: string;
  readonly note: string;
  readonly predicate: SimPredicate;
}

function example(base: Omit<PredicateExample, 'declaration' | 'implementation'>, implementation: string): PredicateExample {
  return { ...base, implementation, declaration: `Predicate<String> ${base.variable} = ${implementation};` };
}

export const predicateExamples: Readonly<Record<PredicateExampleId, PredicateExample>> = {
  lambda: example(
    {
      id: 'lambda',
      title: 'Lambda simple',
      setup: [],
      variable: 'largo',
      note: 'Recibe un String y responde sí o no. Siempre la misma respuesta para la misma entrada.',
      predicate: largo,
    },
    's -> s.length() > 3',
  ),
  and: example(
    {
      id: 'and',
      title: 'Combinar con and',
      setup: [LARGO_DECL, EMPIEZA_DECL],
      variable: 'largoYConM',
      note: 'and funciona como &&: si el primero da false, el segundo ni se evalúa (cortocircuito).',
      predicate: and(largo, empiezaPorM),
    },
    'largo.and(empiezaPorM)',
  ),
  or: example(
    {
      id: 'or',
      title: 'Combinar con or',
      setup: [LARGO_DECL, EMPIEZA_DECL],
      variable: 'largoOConM',
      note: 'or funciona como ||: si el primero da true, el resultado ya es true y el segundo no se evalúa.',
      predicate: or(largo, empiezaPorM),
    },
    'largo.or(empiezaPorM)',
  ),
  negate: example(
    {
      id: 'negate',
      title: 'Invertir con negate',
      setup: [LARGO_DECL],
      variable: 'corto',
      note: 'negate devuelve un Predicate nuevo con el resultado contrario. largo no cambia.',
      predicate: negate(largo),
    },
    'largo.negate()',
  ),
};

/** Línea Java de la llamada: `boolean r = largo.test("Ana");` */
export function testCallCode(example: PredicateExample, input: string): string {
  return `boolean r = ${example.variable}.test(${quote(input)});`;
}
