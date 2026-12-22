/**
 * Modelo de datos del simulador de Java Streams.
 *
 * Este módulo es TypeScript puro: no depende de React ni del DOM,
 * para poder testearlo de forma aislada.
 */

/** Valores que puede contener un elemento simulado. */
export type Value = number | string;

/**
 * Un elemento que viaja por el pipeline.
 * `id` identifica el elemento original de la fuente y se conserva
 * aunque `map` cambie su valor, para que la UI pueda animar "la misma ficha".
 */
export interface Item {
  readonly id: number;
  readonly value: Value;
}

/**
 * Un `Consumer` simulado. Como la traza debe ser pura, en lugar de imprimir de verdad
 * devuelve el texto que imprimiría `System.out.println`; el motor lo registra como evento.
 */
export type SimConsumer = (v: Value) => string;

/** Operaciones intermedias soportadas. `code` es el texto Java que se muestra. */
export type IntermediateOp =
  | { readonly kind: 'filter'; readonly code: string; readonly predicate: (v: Value) => boolean }
  | { readonly kind: 'map'; readonly code: string; readonly mapper: (v: Value) => Value }
  /** `flatMap`: el mapper devuelve los elementos del stream interno (vacío = no sale nada). */
  | { readonly kind: 'flatMap'; readonly code: string; readonly mapper: (v: Value) => readonly Value[] }
  | { readonly kind: 'peek'; readonly code: string; readonly action: SimConsumer }
  | { readonly kind: 'sorted'; readonly code: string; readonly comparator?: (a: Value, b: Value) => number }
  | { readonly kind: 'limit'; readonly code: string; readonly maxSize: number };

/** Un `BinaryOperator<T>` simulado: combina el acumulador con el siguiente elemento. */
export type SimBinaryOperator = (acc: Value, next: Value) => Value;

/** Clave de un `Map` simulado: en Java, un `Integer`, `String` o `Boolean`. */
export type Key = Value | boolean;

/** Valor de una entrada: un elemento (`toMap`), un contador (`counting()`) o la lista de un grupo. */
export type MapValue = Value | readonly Value[];

export interface MapEntry {
  readonly key: Key;
  readonly value: MapValue;
}

/**
 * Un `Collector` de `java.util.stream.Collectors`. Los campos `…Code` son las lambdas en Java,
 * para narrar cada paso; `code` es la llamada completa, p. ej. `Collectors.groupingBy(String::length)`.
 */
export type SimCollector =
  | {
      readonly kind: 'groupingBy';
      readonly code: string;
      readonly classifierCode: string;
      readonly classifier: (v: Value) => Key;
      /** Collector de cada grupo: `toList()` (por defecto) o `counting()`. */
      readonly downstream: 'toList' | 'counting';
    }
  | {
      readonly kind: 'partitioningBy';
      readonly code: string;
      readonly predicateCode: string;
      readonly predicate: (v: Value) => boolean;
    }
  | {
      readonly kind: 'joining';
      readonly code: string;
      readonly delimiter: string;
      readonly prefix: string;
      readonly suffix: string;
    }
  | {
      readonly kind: 'toMap';
      readonly code: string;
      readonly keyCode: string;
      readonly keyMapper: (v: Value) => Key;
      readonly valueCode: string;
      readonly valueMapper: (v: Value) => Value;
      /** Función de merge para claves repetidas. Sin ella, una clave repetida lanza IllegalStateException. */
      readonly merge?: { readonly code: string; readonly fn: SimBinaryOperator };
    };

/**
 * Contenedor del Collector en un momento dado:
 *  - `map`: las entradas en el orden en que las recorrería (e imprimiría) Java;
 *  - `text`: lo que lleva `joining`. Antes del finisher, sin prefijo ni sufijo (`finished: false`).
 */
export type CollectorState =
  | { readonly kind: 'map'; readonly entries: readonly MapEntry[] }
  | { readonly kind: 'text'; readonly text: string; readonly finished: boolean };

/** Qué hizo el accumulator del Collector con un elemento. */
export type CollectStep =
  /** `groupingBy`: el clasificador da `key`; `created` = el grupo no existía. */
  | { readonly kind: 'group'; readonly key: Key; readonly created: boolean }
  /** `partitioningBy`: el predicado da `key`. */
  | { readonly kind: 'partition'; readonly key: boolean }
  /** `joining`: añade el elemento (con el delimitador delante, salvo el primero). */
  | { readonly kind: 'join'; readonly first: boolean }
  /** `toMap`: clave nueva. */
  | { readonly kind: 'put'; readonly key: Key; readonly value: Value }
  /** `toMap` con merge: la clave ya existía con `before`; merge(before, value) = after. */
  | { readonly kind: 'merge'; readonly key: Key; readonly before: Value; readonly value: Value; readonly after: Value };

export type TerminalOp =
  | { readonly kind: 'toList'; readonly code: string }
  /** `<R, A> R collect(Collector<? super T, A, R> collector)` */
  | { readonly kind: 'collect'; readonly code: string; readonly collector: SimCollector }
  | { readonly kind: 'forEach'; readonly code: string; readonly action: SimConsumer }
  /** `T reduce(T identity, BinaryOperator<T> accumulator)` */
  | { readonly kind: 'reduce'; readonly code: string; readonly identity: Value; readonly accumulator: SimBinaryOperator }
  /** `Optional<T> reduce(BinaryOperator<T> accumulator)` */
  | { readonly kind: 'reduceOptional'; readonly code: string; readonly accumulator: SimBinaryOperator };

/** Resultado de una reducción: valor directo (con identidad) u Optional (sin identidad). */
export type Reduction =
  | { readonly kind: 'value'; readonly value: Value }
  | { readonly kind: 'optional'; readonly value: Value | null };

/** Descripción inmutable de un pipeline: fuente + intermedias + terminal. */
export interface PipelineDefinition {
  readonly source: readonly Value[];
  /** Texto Java de la fuente, p. ej. `Stream.of(1, 2, 3)`. */
  readonly sourceCode: string;
  readonly ops: readonly IntermediateOp[];
  readonly terminal: TerminalOp;
}

/**
 * Índice de etapa en los eventos:
 *  - `-1` → la fuente
 *  - `0..ops.length-1` → operación intermedia
 *  - `ops.length` → operación terminal
 */
export type StageIndex = number;

/** Un paso observable de la ejecución. La UI reproduce esta lista. */
export type TraceEvent =
  /** Se invoca la operación terminal: hasta aquí no se ha procesado nada. */
  | { readonly type: 'begin' }
  /** La fuente entrega el siguiente elemento. */
  | { readonly type: 'pull'; readonly stage: StageIndex; readonly item: Item }
  | { readonly type: 'filter'; readonly stage: StageIndex; readonly item: Item; readonly passed: boolean }
  | { readonly type: 'map'; readonly stage: StageIndex; readonly input: Item; readonly output: Item }
  /** `flatMap` convierte el elemento en un stream interno con estos elementos. */
  | { readonly type: 'flatMap'; readonly stage: StageIndex; readonly input: Item; readonly outputs: readonly Item[] }
  /** `flatMap` entrega al resto del pipeline el elemento `index` (0-based) de su stream interno. */
  | {
      readonly type: 'flat-emit';
      readonly stage: StageIndex;
      readonly item: Item;
      readonly index: number;
      readonly total: number;
    }
  /** `peek` ejecuta su Consumer y deja pasar el elemento sin cambiarlo. */
  | { readonly type: 'peek'; readonly stage: StageIndex; readonly item: Item; readonly printed: string }
  /** `sorted` guarda el elemento: no puede emitir nada hasta conocer todos. */
  | { readonly type: 'buffer'; readonly stage: StageIndex; readonly item: Item; readonly buffered: readonly Item[] }
  /** `sorted` recibe el fin del flujo, ordena su buffer y empieza a emitir. */
  | { readonly type: 'sort'; readonly stage: StageIndex; readonly items: readonly Item[] }
  /** `limit` deja pasar el elemento (o lo descarta si ya alcanzó el máximo). */
  | { readonly type: 'limit'; readonly stage: StageIndex; readonly item: Item; readonly passed: boolean; readonly remaining: number }
  /** Cortocircuito: la etapa `stage` deja de leer porque aguas abajo ya no se necesitan más elementos. */
  | { readonly type: 'cancel'; readonly stage: StageIndex }
  | { readonly type: 'collect'; readonly stage: StageIndex; readonly item: Item; readonly collected: readonly Item[] }
  /** `forEach` entrega el elemento a su Consumer. */
  | { readonly type: 'consume'; readonly stage: StageIndex; readonly item: Item; readonly printed: string }
  /** `reduce(identidad, op)`: el acumulador arranca con la identidad antes de leer nada. */
  | { readonly type: 'reduce-init'; readonly stage: StageIndex; readonly value: Value }
  /** `reduce(op)` sin identidad: el primer elemento se convierte en acumulador SIN llamar a op. */
  | { readonly type: 'reduce-first'; readonly stage: StageIndex; readonly item: Item }
  /** Se llama a `op.apply(before, item)` y el resultado pasa a ser el acumulador. */
  | {
      readonly type: 'accumulate';
      readonly stage: StageIndex;
      readonly item: Item;
      readonly before: Value;
      readonly after: Value;
    }
  /** `collect`: se llama al supplier del Collector, que crea el contenedor (antes de leer nada). */
  | { readonly type: 'collector-init'; readonly stage: StageIndex; readonly state: CollectorState }
  /** `collect`: el accumulator del Collector mete el elemento en el contenedor. `state` = cómo queda. */
  | {
      readonly type: 'collector-accept';
      readonly stage: StageIndex;
      readonly item: Item;
      readonly step: CollectStep;
      readonly state: CollectorState;
    }
  /** `collect`: el finisher convierte el contenedor en el resultado (p. ej. StringJoiner → String). */
  | { readonly type: 'collector-finish'; readonly stage: StageIndex; readonly state: CollectorState }
  /**
   * Una lambda o el Collector lanza una excepción con este elemento: el stream se interrumpe y es el
   * último evento (no hay `end`). `exception` es lo que imprimiría `System.out.println(e)`.
   */
  | { readonly type: 'throw'; readonly stage: StageIndex; readonly item: Item; readonly exception: string }
  /**
   * Fin de la operación terminal. `result` es la lista (solo `toList`; vacía en el resto),
   * `reduction` el resultado de `reduce` y `collection` el de `collect` (null en el resto).
   */
  | {
      readonly type: 'end';
      readonly result: readonly Value[];
      readonly reduction: Reduction | null;
      readonly collection: CollectorState | null;
    };

export type TraceEventType = TraceEvent['type'];

export interface Trace {
  readonly definition: PipelineDefinition;
  readonly events: readonly TraceEvent[];
  readonly result: readonly Value[];
  readonly reduction: Reduction | null;
  /** Resultado de `collect` (null en el resto de terminales o si se lanzó una excepción). */
  readonly collection: CollectorState | null;
  /** Excepción que interrumpió el stream (`System.out.println(e)`), o null. */
  readonly exception: string | null;
}
