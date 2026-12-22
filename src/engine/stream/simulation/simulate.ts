import { createCollectSink, StreamAborted } from './collectSink';
import type {
  CollectorState,
  IntermediateOp,
  Item,
  PipelineDefinition,
  Reduction,
  TerminalOp,
  Trace,
  TraceEvent,
  Value,
} from './types';

/**
 * Réplica simplificada del modelo interno de `java.util.stream`.
 *
 * En Java, al invocar la operación terminal se construye una cadena de
 * `Sink` (uno por operación) y la fuente *empuja* cada elemento por toda
 * la cadena antes de pasar al siguiente. Eso da:
 *  - evaluación perezosa: nada ocurre hasta la operación terminal;
 *  - procesamiento elemento a elemento (no etapa a etapa);
 *  - operaciones con estado (`sorted`) que acumulan hasta `end()`;
 *  - cortocircuito (`limit`) vía `cancellationRequested()`.
 */
export interface Sink {
  begin(): void;
  accept(item: Item): void;
  end(): void;
  cancellationRequested(): boolean;
}

export type Emit = (event: TraceEvent) => void;

/** Orden natural de Java (`Comparable`): números por valor, cadenas como `String.compareTo`. */
export function naturalOrder(a: Value, b: Value): number {
  if (typeof a !== typeof b) {
    throw new TypeError(`ClassCastException: no se pueden comparar ${typeof a} y ${typeof b}`);
  }
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** El sink terminal además expone el resultado de la reducción o del Collector (si lo hay). */
export interface TerminalSink extends Sink {
  reduction(): Reduction | null;
  collection?(): CollectorState | null;
}

function createTerminalSink(terminal: TerminalOp, stage: number, emit: Emit, collected: Item[]): TerminalSink {
  switch (terminal.kind) {
    case 'toList':
      return {
        begin() {},
        accept(item) {
          collected.push(item);
          emit({ type: 'collect', stage, item, collected: [...collected] });
        },
        end() {},
        cancellationRequested: () => false,
        reduction: () => null,
      };

    case 'forEach':
      // Equivale a ForEachOps.ForEachOp: llama a consumer.accept(t) y no guarda nada.
      return {
        begin() {},
        accept(item) {
          emit({ type: 'consume', stage, item, printed: terminal.action(item.value) });
        },
        end() {},
        cancellationRequested: () => false,
        reduction: () => null,
      };

    case 'reduce': {
      // Equivale a ReduceOps.makeRef(seed, reducer, combiner):
      //   begin() { state = seed; }   accept(t) { state = reducer.apply(state, t); }
      let state: Value = terminal.identity;
      return {
        begin() {
          state = terminal.identity;
          emit({ type: 'reduce-init', stage, value: state });
        },
        accept(item) {
          const before = state;
          state = terminal.accumulator(before, item.value);
          emit({ type: 'accumulate', stage, item, before, after: state });
        },
        end() {},
        cancellationRequested: () => false,
        reduction: () => ({ kind: 'value', value: state }),
      };
    }

    case 'reduceOptional': {
      // Equivale a ReduceOps.makeRef(operator):
      //   accept(t) { if (empty) { empty = false; state = t; } else { state = operator.apply(state, t); } }
      //   get() → empty ? Optional.empty() : Optional.of(state)
      let empty = true;
      let state: Value | null = null;
      return {
        begin() {
          empty = true;
          state = null;
        },
        accept(item) {
          if (empty || state === null) {
            empty = false;
            state = item.value;
            emit({ type: 'reduce-first', stage, item });
          } else {
            const before: Value = state;
            state = terminal.accumulator(before, item.value);
            emit({ type: 'accumulate', stage, item, before, after: state });
          }
        },
        end() {},
        cancellationRequested: () => false,
        reduction: () => ({ kind: 'optional', value: empty ? null : state }),
      };
    }

    case 'collect':
      return createCollectSink(terminal.collector, stage, emit);
  }
}

/** `newId` da identificadores únicos a los elementos que crea `flatMap` (los de la fuente son 0..n-1). */
function createOpSink(op: IntermediateOp, stage: number, downstream: Sink, emit: Emit, newId: () => number): Sink {
  switch (op.kind) {
    case 'filter':
      return {
        begin: () => downstream.begin(),
        accept(item) {
          const passed = op.predicate(item.value);
          emit({ type: 'filter', stage, item, passed });
          if (passed) downstream.accept(item);
        },
        end: () => downstream.end(),
        cancellationRequested: () => downstream.cancellationRequested(),
      };

    case 'map':
      return {
        begin: () => downstream.begin(),
        accept(item) {
          const output: Item = { id: item.id, value: op.mapper(item.value) };
          emit({ type: 'map', stage, input: item, output });
          downstream.accept(output);
        },
        end: () => downstream.end(),
        cancellationRequested: () => downstream.cancellationRequested(),
      };

    case 'flatMap': {
      // Equivale a ReferencePipeline.flatMap (Java 10+, JDK-8075939). Si alguien ha preguntado ya
      // por la cancelación (hay un cortocircuito aguas abajo), entrega el stream interno elemento a
      // elemento comprobando antes de cada uno; si no, lo entrega entero (forEach).
      let cancellationRequestedCalled = false;
      return {
        begin: () => downstream.begin(),
        accept(item) {
          const outputs: Item[] = op.mapper(item.value).map((value) => ({ id: newId(), value }));
          emit({ type: 'flatMap', stage, input: item, outputs });
          for (let index = 0; index < outputs.length; index++) {
            if (cancellationRequestedCalled && downstream.cancellationRequested()) {
              emit({ type: 'cancel', stage });
              break;
            }
            const inner = outputs[index]!;
            emit({ type: 'flat-emit', stage, item: inner, index, total: outputs.length });
            downstream.accept(inner);
          }
        },
        end: () => downstream.end(),
        cancellationRequested() {
          cancellationRequestedCalled = true;
          return downstream.cancellationRequested();
        },
      };
    }

    case 'peek':
      // Equivale a ReferencePipeline.peek: ejecuta la acción y pasa el MISMO elemento.
      return {
        begin: () => downstream.begin(),
        accept(item) {
          emit({ type: 'peek', stage, item, printed: op.action(item.value) });
          downstream.accept(item);
        },
        end: () => downstream.end(),
        cancellationRequested: () => downstream.cancellationRequested(),
      };

    case 'sorted': {
      // Equivale a SortedOps.RefSortingSink.
      const buffer: Item[] = [];
      const compare = op.comparator ?? naturalOrder;
      return {
        begin: () => downstream.begin(),
        accept(item) {
          buffer.push(item);
          emit({ type: 'buffer', stage, item, buffered: [...buffer] });
        },
        end() {
          // Array.prototype.sort es estable, igual que el sort de objetos de Java.
          const sorted = [...buffer].sort((a, b) => compare(a.value, b.value));
          emit({ type: 'sort', stage, items: sorted });
          for (const item of sorted) {
            if (downstream.cancellationRequested()) {
              emit({ type: 'cancel', stage });
              break;
            }
            downstream.accept(item);
          }
          downstream.end();
        },
        // sorted necesita ver TODOS los elementos: nunca pide cortar a la fuente,
        // aunque haya un limit aguas abajo.
        cancellationRequested: () => false,
      };
    }

    case 'limit': {
      // Equivale al sink de SliceOps con skip = 0.
      let remaining = op.maxSize;
      return {
        begin: () => downstream.begin(),
        accept(item) {
          if (remaining > 0) {
            remaining--;
            emit({ type: 'limit', stage, item, passed: true, remaining });
            downstream.accept(item);
          } else {
            emit({ type: 'limit', stage, item, passed: false, remaining });
          }
        },
        end: () => downstream.end(),
        cancellationRequested: () => remaining === 0 || downstream.cancellationRequested(),
      };
    }
  }
}

/**
 * Ejecuta un pipeline y devuelve la traza completa de eventos.
 * Llamar a esta función equivale a invocar la operación terminal en Java.
 */
export function simulate(definition: PipelineDefinition): Trace {
  const events: TraceEvent[] = [];
  const emit: Emit = (e) => events.push(e);
  const collected: Item[] = [];
  const { ops, source } = definition;

  for (const op of ops) {
    if (op.kind === 'limit' && (op.maxSize < 0 || !Number.isInteger(op.maxSize))) {
      throw new RangeError(`IllegalArgumentException: ${op.maxSize}`);
    }
  }

  // Se encadenan los sinks de atrás hacia delante, como hace AbstractPipeline.wrapSink.
  const terminalSink = createTerminalSink(definition.terminal, ops.length, emit, collected);
  let sink: Sink = terminalSink;
  let nextId = source.length;
  const newId = () => nextId++;
  for (let i = ops.length - 1; i >= 0; i--) {
    sink = createOpSink(ops[i]!, i, sink, emit, newId);
  }

  // Java solo comprueba la cancelación si el pipeline tiene alguna operación de cortocircuito.
  const shortCircuit = ops.some((op) => op.kind === 'limit');

  emit({ type: 'begin' });
  try {
    sink.begin();
    for (let i = 0; i < source.length; i++) {
      if (shortCircuit && sink.cancellationRequested()) {
        emit({ type: 'cancel', stage: -1 });
        break;
      }
      const item: Item = { id: i, value: source[i]! };
      emit({ type: 'pull', stage: -1, item });
      sink.accept(item);
    }
    sink.end();
  } catch (e) {
    // Una excepción de Java interrumpe el stream: la traza acaba en el evento `throw`, sin `end`.
    if (!(e instanceof StreamAborted)) throw e;
    return { definition, events, result: [], reduction: null, collection: null, exception: e.message };
  }

  const result = collected.map((it) => it.value);
  const reduction = terminalSink.reduction();
  const collection = terminalSink.collection?.() ?? null;
  emit({ type: 'end', result, reduction, collection });
  return { definition, events, result, reduction, collection, exception: null };
}

/** Lo que habría impreso System.out.println, en orden, hasta el evento `upTo` (excluido). */
export function printedLines(events: readonly TraceEvent[], upTo = events.length): string[] {
  const lines: string[] = [];
  for (let i = 0; i < Math.min(upTo, events.length); i++) {
    const e = events[i]!;
    if (e.type === 'peek' || e.type === 'consume') lines.push(e.printed);
  }
  return lines;
}
