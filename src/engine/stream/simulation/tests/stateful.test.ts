import { describe, expect, it, vi } from 'vitest';
import { SimStream } from '@/engine/stream/simulation/stream';
import type { Value } from '@/engine/stream/simulation/types';
import { compact, isEven, times10 } from './testUtils';

// Operaciones con estado y cortocircuito: sorted, limit y sus combinaciones.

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
