/** Utilidades compartidas por los tests del motor de streams (no se usa en la web). */
import type { CollectStep, TraceEvent, Value } from '@/engine/stream/simulation/types';

/** Representación compacta de la traza para comparar órdenes de ejecución. */
export function compact(events: readonly TraceEvent[]): string[] {
  return events.map((e) => {
    switch (e.type) {
      case 'begin':
        return 'begin';
      case 'pull':
        return `pull ${e.item.value}`;
      case 'filter':
        return `filter ${e.item.value} ${e.passed ? 'ok' : 'x'}`;
      case 'map':
        return `map ${e.input.value}->${e.output.value}`;
      case 'flatMap':
        return `flatMap ${e.input.value}->[${e.outputs.map((o) => o.value).join(',')}]`;
      case 'flat-emit':
        return `emit ${e.item.value}`;
      case 'peek':
        return `peek ${e.item.value}: ${e.printed}`;
      case 'consume':
        return `forEach ${e.item.value}: ${e.printed}`;
      case 'reduce-init':
        return `init ${e.value}`;
      case 'reduce-first':
        return `first ${e.item.value}`;
      case 'accumulate':
        return `op(${e.before},${e.item.value})=${e.after}`;
      case 'buffer':
        return `buffer ${e.item.value}`;
      case 'sort':
        return `sort [${e.items.map((i) => i.value).join(',')}]`;
      case 'limit':
        return `limit ${e.item.value} ${e.passed ? 'ok' : 'x'}`;
      case 'cancel':
        return `cancel@${e.stage}`;
      case 'collect':
        return `collect ${e.item.value}`;
      case 'collector-init':
        return 'supplier';
      case 'collector-accept':
        return `acc ${e.item.value}: ${compactStep(e.step)}`;
      case 'collector-finish':
        return `finisher ${e.state.kind === 'text' ? e.state.text : ''}`;
      case 'throw':
        return `throw ${e.item.value}: ${e.exception}`;
      case 'end':
        return `end [${e.result.join(',')}]`;
    }
  });
}

function compactStep(step: CollectStep): string {
  switch (step.kind) {
    case 'group':
      return `group ${String(step.key)}${step.created ? ' new' : ''}`;
    case 'partition':
      return `partition ${step.key}`;
    case 'join':
      return step.first ? 'join first' : 'join';
    case 'put':
      return `put ${String(step.key)}=${step.value}`;
    case 'merge':
      return `merge ${String(step.key)}: (${step.before},${step.value})=${step.after}`;
  }
}

export const isEven =(v: Value) => (v as number) % 2 === 0;
export const times10 = (v: Value) => (v as number) * 10;
