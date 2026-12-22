import { printedLines } from '@/engine/stream/simulation/simulate';
import type { Item, StageIndex, Trace, TraceEvent, Value } from '@/engine/stream/simulation/types';

/** Qué le pasa a la ficha visible en el paso actual. */
export type TokenStatus =
  | 'arriving'
  | 'passed'
  | 'dropped'
  | 'transformed'
  | 'peeked'
  | 'collected'
  | 'consumed'
  | 'accumulated'
  | 'expanded'
  | 'emitted';

export interface Token {
  readonly item: Item;
  readonly stage: StageIndex;
  readonly status: TokenStatus;
  /** Valor anterior cuando `map` lo transforma. */
  readonly previous?: Item;
  /** Cuántos elementos tiene el stream interno de `flatMap` (status 'expanded'). */
  readonly count?: number;
}

/**
 * Estado completo de la visualización tras aplicar los `step` primeros eventos.
 * Es una función pura de (traza, paso): avanzar o retroceder es solo cambiar `step`.
 */
export interface Snapshot {
  readonly step: number;
  readonly total: number;
  readonly current: TraceEvent | null;
  readonly started: boolean;
  readonly finished: boolean;
  /** Elementos de la fuente que aún no se han leído. */
  readonly pending: readonly Item[];
  /** Si hubo cortocircuito, los `pending` ya nunca se leerán. */
  readonly cancelled: boolean;
  /** Etapas intermedias que dejaron de emitir por cortocircuito (sorted, flatMap). */
  readonly cancelledStages: ReadonlySet<StageIndex>;
  readonly token: Token | null;
  /** Por etapa: buffer de cada `sorted` o lo que le queda por entregar a cada `flatMap`. */
  readonly buffers: ReadonlyMap<StageIndex, readonly Item[]>;
  readonly collected: readonly Item[];
  /** Acumulador de reduce (null = aún sin valor, o stream vacío sin identidad). */
  readonly accumulator: Value | null;
  /** Salida de consola acumulada (peek / forEach). */
  readonly printed: readonly string[];
}

function tokenFor(event: TraceEvent): Token | null {
  switch (event.type) {
    case 'pull':
      return { item: event.item, stage: event.stage, status: 'arriving' };
    case 'filter':
      return { item: event.item, stage: event.stage, status: event.passed ? 'passed' : 'dropped' };
    case 'map':
      return { item: event.output, stage: event.stage, status: 'transformed', previous: event.input };
    case 'flatMap':
      return { item: event.input, stage: event.stage, status: 'expanded', count: event.outputs.length };
    case 'flat-emit':
      return { item: event.item, stage: event.stage, status: 'emitted' };
    case 'peek':
      return { item: event.item, stage: event.stage, status: 'peeked' };
    case 'consume':
      return { item: event.item, stage: event.stage, status: 'consumed' };
    case 'limit':
      return { item: event.item, stage: event.stage, status: event.passed ? 'passed' : 'dropped' };
    case 'collect':
      return { item: event.item, stage: event.stage, status: 'collected' };
    case 'reduce-first':
    case 'accumulate':
      return { item: event.item, stage: event.stage, status: 'accumulated' };
    default:
      return null;
  }
}

export function snapshotAt(trace: Trace, step: number): Snapshot {
  const { events, definition } = trace;
  const clamped = Math.max(0, Math.min(step, events.length));
  const buffers = new Map<StageIndex, readonly Item[]>();
  let pulled = 0;
  let cancelled = false;
  const cancelledStages = new Set<StageIndex>();
  let collected: readonly Item[] = [];
  let accumulator: Value | null = null;

  for (let i = 0; i < clamped; i++) {
    const e = events[i]!;
    if (e.type === 'pull') pulled++;
    else if (e.type === 'cancel' && e.stage === -1) cancelled = true;
    else if (e.type === 'cancel') cancelledStages.add(e.stage);
    else if (e.type === 'buffer') buffers.set(e.stage, e.buffered);
    else if (e.type === 'collect') collected = e.collected;
    else if (e.type === 'sort') buffers.set(e.stage, e.items);
    // flatMap: su stream interno queda pendiente y se vacía a medida que entrega cada elemento.
    else if (e.type === 'flatMap') buffers.set(e.stage, e.outputs);
    else if (e.type === 'flat-emit') buffers.set(e.stage, (buffers.get(e.stage) ?? []).filter((it) => it.id !== e.item.id));
    else if (e.type === 'reduce-init') accumulator = e.value;
    else if (e.type === 'reduce-first') accumulator = e.item.value;
    else if (e.type === 'accumulate') accumulator = e.after;
  }

  // Al emitir desde sorted, el elemento sale del buffer.
  for (let i = 0; i < clamped; i++) {
    const e = events[i]!;
    if (e.type === 'sort') {
      const emittedIds = new Set<number>();
      for (let j = i + 1; j < clamped; j++) {
        const next = events[j]!;
        if (next.type === 'sort' || next.type === 'end') break;
        const t = next.type === 'buffer' ? { item: next.item, stage: next.stage } : tokenFor(next);
        if (t && t.stage > e.stage) emittedIds.add(t.item.id);
      }
      buffers.set(e.stage, e.items.filter((it) => !emittedIds.has(it.id)));
    }
  }

  const current = clamped > 0 ? events[clamped - 1]! : null;
  return {
    step: clamped,
    total: events.length,
    current,
    started: clamped > 0,
    finished: current?.type === 'end',
    pending: definition.source.slice(pulled).map((value, k) => ({ id: pulled + k, value })),
    cancelled,
    cancelledStages,
    token: current ? tokenFor(current) : null,
    buffers,
    collected,
    accumulator,
    printed: printedLines(events, clamped),
  };
}
