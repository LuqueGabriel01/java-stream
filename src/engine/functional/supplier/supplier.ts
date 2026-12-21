/**
 * Simulación de `java.util.function.Supplier<T>`:
 *
 *   @FunctionalInterface
 *   public interface Supplier<T> { T get(); }
 *
 * No recibe nada y devuelve un T cada vez que se llama a `get()`.
 * TS puro: sin React ni DOM.
 */

export interface SupplierOutput {
  /** Número de llamada a get(), empezando en 1. */
  readonly call: number;
  /** Cómo lo mostraría Java (toString). */
  readonly text: string;
  /**
   * Identidad del objeto devuelto. Dos salidas con la misma identidad son el
   * mismo objeto (`==` da true). Los literales String se internan: misma identidad.
   */
  readonly identity: number;
  /** Línea Java de la llamada, p. ej. `String r1 = saludo.get();` */
  readonly callCode: string;
}

export interface SupplierExample {
  readonly id: SupplierExampleId;
  readonly title: string;
  /** Líneas Java previas necesarias (p. ej. declarar el contador). */
  readonly setup: readonly string[];
  /** Lambda o referencia a método, p. ej. `() -> "¡Hola!"`. */
  readonly implementation: string;
  /** Declaración completa, p. ej. `Supplier<String> saludo = () -> "¡Hola!";` */
  readonly declaration: string;
  readonly variable: string;
  readonly javaType: string;
  /** Qué hay que observar en este ejemplo. */
  readonly note: string;
  /** Resultado de llamar a get() `n` veces desde el estado inicial. */
  calls(n: number): readonly SupplierOutput[];
}

export type SupplierExampleId = 'constant' | 'counter' | 'newList';

/** Máximo de llamadas que muestra la animación. */
export const MAX_SUPPLIER_CALLS = 6;

/**
 * Construye un ejemplo a partir de una función de paso pura:
 * estado → (salida, nuevo estado). Así `calls(n)` es determinista y testeable.
 */
function fromStep<S>(
  base: Omit<SupplierExample, 'calls' | 'declaration'>,
  initial: S,
  step: (state: S, call: number) => { text: string; identity: number; state: S },
): SupplierExample {
  return {
    ...base,
    declaration: `Supplier<${base.javaType}> ${base.variable} = ${base.implementation};`,
    calls(n) {
      if (!Number.isInteger(n) || n < 0) throw new RangeError(`Número de llamadas inválido: ${n}`);
      const out: SupplierOutput[] = [];
      let state = initial;
      for (let call = 1; call <= n; call++) {
        const r = step(state, call);
        state = r.state;
        out.push({
          call,
          text: r.text,
          identity: r.identity,
          callCode: `${base.javaType} r${call} = ${base.variable}.get();`,
        });
      }
      return out;
    },
  };
}

export const supplierExamples: Readonly<Record<SupplierExampleId, SupplierExample>> = {
  constant: fromStep(
    {
      id: 'constant',
      title: 'Valor constante',
      setup: [],
      implementation: '() -> "¡Hola!"',
      variable: 'saludo',
      javaType: 'String',
      note: 'Siempre devuelve lo mismo. Además es el mismo objeto, porque los literales String se reutilizan: si llamas dos veces a get(), r1 == r2 da true.',
    },
    null,
    (state) => ({ text: '"¡Hola!"', identity: 1, state }),
  ),

  counter: fromStep(
    {
      id: 'counter',
      title: 'Con estado externo',
      setup: ['AtomicInteger contador = new AtomicInteger();'],
      implementation: 'contador::incrementAndGet',
      variable: 'siguiente',
      javaType: 'Integer',
      note: 'Cada get() devuelve un valor distinto. El estado no está en el Supplier, sino en el AtomicInteger que captura.',
    },
    0,
    (count) => ({ text: String(count + 1), identity: count + 1, state: count + 1 }),
  ),

  newList: fromStep(
    {
      id: 'newList',
      title: 'Referencia a constructor',
      setup: [],
      implementation: 'ArrayList::new',
      variable: 'nuevaLista',
      javaType: 'List<String>',
      note: 'Todas se ven iguales ([]), pero cada get() crea un objeto nuevo: si llamas dos veces a get(), r1 == r2 da false.',
    },
    0,
    (created) => ({ text: '[]', identity: created + 1, state: created + 1 }),
  ),
};

/** Equivalente a `ri == rj` en Java para dos salidas. */
export function sameObject(a: SupplierOutput, b: SupplierOutput): boolean {
  return a.identity === b.identity;
}
