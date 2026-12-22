/**
 * Sink terminal de `collect(Collector)`. Equivale a ReduceOps.makeRef(collector):
 *   begin()   { state = supplier.get(); }
 *   accept(t) { accumulator.accept(state, t); }
 *   y al terminar, si el Collector no es IDENTITY_FINISH, `finisher.apply(state)`.
 * El contenedor de cada Collector es el del JDK (Collectors.java, JDK 17):
 *  - groupingBy:     HashMap + computeIfAbsent(clave, k -> new ArrayList<>()).add(t)
 *  - partitioningBy: Partition(false → lista, true → lista); las dos claves existen desde el principio
 *  - joining:        StringJoiner(delimitador, prefijo, sufijo); el finisher es toString()
 *  - toMap:          HashMap + putIfAbsent (clave repetida → IllegalStateException) o merge(k, v, fn)
 */
import { JavaHashMap } from '@/engine/stream/collectors/javaHashMap';
import type { CollectorState, Item, Key, MapValue, SimCollector, Value } from './types';
import type { Emit, TerminalSink } from './simulate';

/** Se lanza tras emitir un evento `throw`: corta la ejecución del stream, como una excepción en Java. */
export class StreamAborted extends Error {}

const mapState = (map: JavaHashMap<MapValue>): CollectorState => ({ kind: 'map', entries: map.entries() });

export function createCollectSink(collector: SimCollector, stage: number, emit: Emit): TerminalSink {
  const base = { cancellationRequested: () => false, reduction: () => null };
  switch (collector.kind) {
    case 'groupingBy': {
      let map = new JavaHashMap<MapValue>();
      return {
        ...base,
        begin() {
          map = new JavaHashMap<MapValue>();
          emit({ type: 'collector-init', stage, state: mapState(map) });
        },
        accept(item) {
          const key = collector.classifier(item.value);
          const counting = collector.downstream === 'counting';
          const { value, created } = map.computeIfAbsent(key, () => (counting ? 0 : []));
          // El contenedor del grupo (ArrayList o contador de counting) recibe el elemento.
          map.replace(key, counting ? (value as number) + 1 : [...(value as readonly Value[]), item.value]);
          emit({ type: 'collector-accept', stage, item, step: { kind: 'group', key, created }, state: mapState(map) });
        },
        end() {},
        collection: () => mapState(map),
      };
    }

    case 'partitioningBy': {
      let lists: { false: readonly Value[]; true: readonly Value[] } = { false: [], true: [] };
      // Partition recorre siempre false y luego true.
      const state = (): CollectorState => ({
        kind: 'map',
        entries: [
          { key: false, value: lists.false },
          { key: true, value: lists.true },
        ],
      });
      return {
        ...base,
        begin() {
          lists = { false: [], true: [] };
          emit({ type: 'collector-init', stage, state: state() });
        },
        accept(item) {
          const key = collector.predicate(item.value);
          lists = key ? { ...lists, true: [...lists.true, item.value] } : { ...lists, false: [...lists.false, item.value] };
          emit({ type: 'collector-accept', stage, item, step: { kind: 'partition', key }, state: state() });
        },
        end() {},
        collection: state,
      };
    }

    case 'joining': {
      let text = '';
      let count = 0;
      let finished = false;
      const state = (): CollectorState =>
        finished
          ? { kind: 'text', text: `${collector.prefix}${text}${collector.suffix}`, finished: true }
          : { kind: 'text', text, finished: false };
      return {
        ...base,
        begin() {
          text = '';
          count = 0;
          finished = false;
          emit({ type: 'collector-init', stage, state: state() });
        },
        accept(item) {
          // En Java, joining() solo acepta CharSequence: con un Stream<Integer> no compila.
          if (typeof item.value !== 'string') {
            throw new TypeError('joining necesita un Stream<String>: con otros tipos no compila');
          }
          const first = count === 0;
          text += (first ? '' : collector.delimiter) + item.value;
          count++;
          emit({ type: 'collector-accept', stage, item, step: { kind: 'join', first }, state: state() });
        },
        end() {
          finished = true;
          emit({ type: 'collector-finish', stage, state: state() });
        },
        collection: state,
      };
    }

    case 'toMap': {
      let map = new JavaHashMap<MapValue>();
      const { merge } = collector;
      return {
        ...base,
        begin() {
          map = new JavaHashMap<MapValue>();
          emit({ type: 'collector-init', stage, state: mapState(map) });
        },
        accept(item: Item) {
          const key: Key = collector.keyMapper(item.value);
          const value = collector.valueMapper(item.value);
          if (merge) {
            const { before, after } = map.merge(key, value, (a, b) => merge.fn(a as Value, b as Value));
            const step =
              before === undefined
                ? ({ kind: 'put', key, value } as const)
                : ({ kind: 'merge', key, before: before as Value, value, after: after as Value } as const);
            emit({ type: 'collector-accept', stage, item, step, state: mapState(map) });
            return;
          }
          const previous = map.putIfAbsent(key, value);
          if (previous !== undefined) {
            // Collectors.duplicateKeyException (Java 9+).
            const exception = `java.lang.IllegalStateException: Duplicate key ${String(key)} (attempted merging values ${String(previous)} and ${value})`;
            emit({ type: 'throw', stage, item, exception });
            throw new StreamAborted(exception);
          }
          emit({ type: 'collector-accept', stage, item, step: { kind: 'put', key, value }, state: mapState(map) });
        },
        end() {},
        collection: () => mapState(map),
      };
    }
  }
}
