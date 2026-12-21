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
  | { readonly kind: 'peek'; readonly code: string; readonly action: SimConsumer }
  | { readonly kind: 'sorted'; readonly code: string; readonly comparator?: (a: Value, b: Value) => number }
  | { readonly kind: 'limit'; readonly code: string; readonly maxSize: number };

export type TerminalOp =
  | { readonly kind: 'toList'; readonly code: string }
  | { readonly kind: 'forEach'; readonly code: string; readonly action: SimConsumer };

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
  /** Fin de la operación terminal con su resultado (vacío para `forEach`, que es void). */
  | { readonly type: 'end'; readonly result: readonly Value[] };

export type TraceEventType = TraceEvent['type'];

export interface Trace {
  readonly definition: PipelineDefinition;
  readonly events: readonly TraceEvent[];
  readonly result: readonly Value[];
}
