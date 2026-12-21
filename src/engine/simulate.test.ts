import { describe, expect, it, vi } from 'vitest';
import { SimStream } from './stream';
import { simulate } from './simulate';
import type { TraceEvent, Value } from './types';

/** Representación compacta de la traza para comparar órdenes de ejecución. */
function compact(events: readonly TraceEvent[]): string[] {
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
      case 'end':
        return `end [${e.result.join(',')}]`;
    }
  });
}

const isEven = (v: Value) => (v as number) % 2 === 0;
const times10 = (v: Value) => (v as number) * 10;

describe('evaluación perezosa', () => {
  it('no ejecuta ninguna lambda hasta la operación terminal', () => {
    const predicate = vi.fn(isEven);
    const mapper = vi.fn(times10);

    const pipeline = SimStream.of(1, 2, 3).filter('n -> n % 2 == 0', predicate).map('n -> n * 10', mapper);

    expect(predicate).not.toHaveBeenCalled();
    expect(mapper).not.toHaveBeenCalled();

    pipeline.toList();

    expect(predicate).toHaveBeenCalledTimes(3);
    expect(mapper).toHaveBeenCalledTimes(1);
  });

  it('las operaciones intermedias devuelven pipelines nuevos e inmutables', () => {
    const base = SimStream.of(1, 2, 3);
    const filtered = base.filter('n -> n > 1', (v) => (v as number) > 1);

    expect(base.toList().result).toEqual([1, 2, 3]);
    expect(filtered.toList().result).toEqual([2, 3]);
  });

  it('el primer evento es begin, y no hay eventos anteriores a la terminal', () => {
    const { events } = SimStream.of(1).toList();
    expect(events[0]).toEqual({ type: 'begin' });
  });
});

describe('filter → map → toList', () => {
  const trace = SimStream.of(1, 2, 3, 4)
    .filter('n -> n % 2 == 0', isEven)
    .map('n -> n * 10', times10)
    .toList();

  it('produce el resultado correcto', () => {
    expect(trace.result).toEqual([20, 40]);
  });

  it('procesa elemento a elemento, no etapa a etapa', () => {
    expect(compact(trace.events)).toEqual([
      'begin',
      'pull 1',
      'filter 1 x',
      'pull 2',
      'filter 2 ok',
      'map 2->20',
      'collect 20',
      'pull 3',
      'filter 3 x',
      'pull 4',
      'filter 4 ok',
      'map 4->40',
      'collect 40',
      'end [20,40]',
    ]);
  });

  it('map conserva la identidad del elemento original', () => {
    const map = trace.events.find((e) => e.type === 'map');
    expect(map?.type === 'map' && map.input.id === map.output.id).toBe(true);
  });

  it('sin elementos solo hay begin y end', () => {
    const empty = SimStream.of().filter('n -> true', () => true).toList();
    expect(compact(empty.events)).toEqual(['begin', 'end []']);
  });
});

describe('sorted (operación con estado)', () => {
  it('acumula todos los elementos y solo emite al terminar la fuente', () => {
    const trace = SimStream.of(3, 1, 2).sorted().map('n -> n * 10', times10).toList();

    expect(compact(trace.events)).toEqual([
      'begin',
      'pull 3',
      'buffer 3',
      'pull 1',
      'buffer 1',
      'pull 2',
      'buffer 2',
      'sort [1,2,3]',
      'map 1->10',
      'collect 10',
      'map 2->20',
      'collect 20',
      'map 3->30',
      'collect 30',
      'end [10,20,30]',
    ]);
  });

  it('es estable con un comparador que empata', () => {
    const byLength = (a: Value, b: Value) => String(a).length - String(b).length;
    const trace = SimStream.of('ccc', 'b', 'a', 'dd').sorted('Comparator.comparing(String::length)', byLength).toList();
    expect(trace.result).toEqual(['b', 'a', 'dd', 'ccc']);
  });

  it('ordena cadenas por orden natural', () => {
    expect(SimStream.of('pera', 'Banana', 'manzana').sorted().toList().result).toEqual(['Banana', 'manzana', 'pera']);
  });

  it('lanza ClassCastException si los tipos no son comparables', () => {
    expect(() => SimStream.of(1, 'a').sorted().toList()).toThrow(/ClassCastException/);
  });
});

describe('limit (cortocircuito)', () => {
  it('deja de leer la fuente en cuanto tiene suficientes elementos', () => {
    const trace = SimStream.of(1, 2, 3, 4, 5, 6).limit(2).toList();

    expect(trace.result).toEqual([1, 2]);
    expect(compact(trace.events)).toEqual([
      'begin',
      'pull 1',
      'limit 1 ok',
      'collect 1',
      'pull 2',
      'limit 2 ok',
      'collect 2',
      'cancel@-1',
      'end [1,2]',
    ]);
  });

  it('filter + limit: solo se evalúa el predicado hasta encontrar los necesarios', () => {
    const predicate = vi.fn(isEven);
    const trace = SimStream.of(1, 2, 3, 4, 5, 6, 7, 8).filter('n -> n % 2 == 0', predicate).limit(2).toList();

    expect(trace.result).toEqual([2, 4]);
    expect(predicate).toHaveBeenCalledTimes(4);
    expect(trace.events.filter((e) => e.type === 'pull')).toHaveLength(4);
  });

  it('limit(0) no lee ningún elemento', () => {
    const trace = SimStream.of(1, 2, 3).limit(0).toList();
    expect(compact(trace.events)).toEqual(['begin', 'cancel@-1', 'end []']);
  });

  it('un limit mayor que la fuente lee todo sin cortocircuito', () => {
    const trace = SimStream.of(1, 2).limit(5).toList();
    expect(trace.result).toEqual([1, 2]);
    expect(trace.events.some((e) => e.type === 'cancel')).toBe(false);
  });

  it('rechaza tamaños negativos como IllegalArgumentException', () => {
    expect(() => SimStream.of(1).limit(-1).toList()).toThrow(/IllegalArgumentException/);
  });
});

describe('sorted + limit', () => {
  it('sorted().limit(n) tiene que leer TODA la fuente (sorted no propaga la cancelación)', () => {
    const trace = SimStream.of(5, 3, 1, 4, 2).sorted().limit(2).toList();

    expect(trace.result).toEqual([1, 2]);
    expect(trace.events.filter((e) => e.type === 'pull')).toHaveLength(5);
    expect(compact(trace.events).slice(-7)).toEqual([
      'sort [1,2,3,4,5]',
      'limit 1 ok',
      'collect 1',
      'limit 2 ok',
      'collect 2',
      `cancel@0`,
      'end [1,2]',
    ]);
  });

  it('limit(n).sorted() corta la fuente antes de ordenar', () => {
    const trace = SimStream.of(5, 3, 1, 4, 2).limit(3).sorted().toList();

    expect(trace.result).toEqual([1, 3, 5]);
    expect(trace.events.filter((e) => e.type === 'pull')).toHaveLength(3);
    expect(compact(trace.events)).toContain('cancel@-1');
  });
});

describe('simulate con definición directa', () => {
  it('es equivalente al builder', () => {
    const viaBuilder = SimStream.of(1, 2, 3).map('n -> n + 1', (v) => (v as number) + 1);
    const direct = simulate(viaBuilder.toListDefinition());
    expect(direct.result).toEqual([2, 3, 4]);
  });
});
