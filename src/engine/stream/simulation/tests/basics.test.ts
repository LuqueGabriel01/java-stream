import { describe, expect, it, vi } from 'vitest';
import { SimStream } from '@/engine/stream/simulation/stream';
import { simulate } from '@/engine/stream/simulation/simulate';
import { compact, isEven, times10 } from './testUtils';

// Pereza, procesamiento elemento a elemento (filter/map) y uso directo de simulate.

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

describe('simulate con definición directa', () => {
  it('es equivalente al builder', () => {
    const viaBuilder = SimStream.of(1, 2, 3).map('n -> n + 1', (v) => (v as number) + 1);
    const direct = simulate(viaBuilder.toListDefinition());
    expect(direct.result).toEqual([2, 3, 4]);
  });
});
