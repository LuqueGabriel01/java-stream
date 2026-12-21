/**
 * Simulación de `java.util.function.Consumer<T>`:
 *
 *   @FunctionalInterface
 *   public interface Consumer<T> {
 *       void accept(T t);
 *       default Consumer<T> andThen(Consumer<? super T> after) { ... }
 *   }
 *
 * Recibe un T y no devuelve nada: su utilidad está en los EFECTOS SECUNDARIOS
 * (imprimir, guardar, modificar algo externo). Aquí esos efectos se modelan
 * como un "mundo" inmutable (consola + lista) para que todo sea puro y testeable.
 * TS puro: sin React ni DOM.
 */

/** Estado externo que un Consumer puede modificar. */
export interface World {
  readonly console: readonly string[];
  /** Contenido de `List<String> invitados`. */
  readonly list: readonly string[];
}

export interface ConsumerCall {
  /** Número de llamada a accept(), empezando en 1. */
  readonly call: number;
  readonly input: string;
  /** Línea Java de la llamada, p. ej. `imprimir.accept("Ana");` */
  readonly callCode: string;
  /** Efectos de esta llamada, en el orden en que ocurren. */
  readonly effects: readonly string[];
  /** Estado del mundo justo después de esta llamada. */
  readonly world: World;
}

export type ConsumerExampleId = 'print' | 'addToList' | 'andThen';

export interface ConsumerExample {
  readonly id: ConsumerExampleId;
  readonly title: string;
  readonly setup: readonly string[];
  readonly variable: string;
  readonly implementation: string;
  readonly declaration: string;
  /** Qué partes del mundo toca este ejemplo (para mostrar solo esas). */
  readonly touches: { readonly console: boolean; readonly list: boolean };
  readonly note: string;
  /** Resultado de llamar a accept() con las `n` primeras entradas. */
  calls(n: number): readonly ConsumerCall[];
}

/** Valores que se van pasando a accept(), en orden. */
export const CONSUMER_INPUTS: readonly string[] = ['Ana', 'Luis', 'Marta'];

export const EMPTY_WORLD: World = { console: [], list: [] };

const quote = (s: string) => `"${s}"`;

/** Un Consumer simulado: (mundo, t) → mundo nuevo + descripción de lo que hizo. */
export type SimAccept = (world: World, t: string) => { world: World; effects: string[] };

const println: SimAccept = (world, t) => ({
  world: { ...world, console: [...world.console, t] },
  effects: [`System.out.println(${quote(t)}) → la consola muestra ${t}`],
});

const addToList: SimAccept = (world, t) => ({
  world: { ...world, list: [...world.list, t] },
  // List.add devuelve boolean (true), pero Consumer.accept es void: el valor se descarta.
  effects: [`invitados.add(${quote(t)}) → devuelve true, pero accept lo descarta`],
});

/**
 * `first.andThen(second)`: ejecuta `first` y después `second` con el MISMO argumento.
 * (En Java, si `first` lanza una excepción, `second` no se ejecuta.)
 */
export function andThen(first: SimAccept, second: SimAccept): SimAccept {
  return (world, t) => {
    const a = first(world, t);
    const b = second(a.world, t);
    return { world: b.world, effects: [...a.effects, ...b.effects] };
  };
}

function example(
  base: Omit<ConsumerExample, 'calls' | 'declaration'>,
  accept: SimAccept,
): ConsumerExample {
  return {
    ...base,
    declaration: `Consumer<String> ${base.variable} = ${base.implementation};`,
    calls(n) {
      if (!Number.isInteger(n) || n < 0 || n > CONSUMER_INPUTS.length) {
        throw new RangeError(`Número de llamadas inválido: ${n}`);
      }
      const out: ConsumerCall[] = [];
      let world = EMPTY_WORLD;
      for (let i = 0; i < n; i++) {
        const input = CONSUMER_INPUTS[i]!;
        const r = accept(world, input);
        world = r.world;
        out.push({
          call: i + 1,
          input,
          callCode: `${base.variable}.accept(${quote(input)});`,
          effects: r.effects,
          world,
        });
      }
      return out;
    },
  };
}

export const consumerExamples: Readonly<Record<ConsumerExampleId, ConsumerExample>> = {
  print: example(
    {
      id: 'print',
      title: 'Imprimir',
      setup: [],
      variable: 'imprimir',
      implementation: 'System.out::println',
      touches: { console: true, list: false },
      note: 'accept no devuelve nada. Todo lo que hace este Consumer es escribir en la consola.',
    },
    println,
  ),

  addToList: example(
    {
      id: 'addToList',
      title: 'Modificar algo externo',
      setup: ['List<String> invitados = new ArrayList<>();'],
      variable: 'apuntar',
      implementation: 'invitados::add',
      touches: { console: false, list: true },
      note: 'List.add devuelve boolean, pero encaja en Consumer porque Java descarta el valor devuelto. El efecto es que la lista externa crece.',
    },
    addToList,
  ),

  andThen: example(
    {
      id: 'andThen',
      title: 'Encadenar con andThen',
      setup: [
        'List<String> invitados = new ArrayList<>();',
        'Consumer<String> imprimir = System.out::println;',
        'Consumer<String> apuntar = invitados::add;',
      ],
      variable: 'ambos',
      implementation: 'imprimir.andThen(apuntar)',
      touches: { console: true, list: true },
      note: 'andThen crea un Consumer nuevo que ejecuta el primero y luego el segundo, los dos con el mismo argumento.',
    },
    andThen(println, addToList),
  ),
};
