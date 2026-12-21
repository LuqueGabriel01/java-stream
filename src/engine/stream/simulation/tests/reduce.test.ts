import { describe, expect, it, vi } from 'vitest';
import { SimStream } from '@/engine/stream/simulation/stream';
import type { Value } from '@/engine/stream/simulation/types';
import { compact } from './testUtils';

// reduce con y sin identidad (BinaryOperator).

describe('reduce (BinaryOperator)', () => {
  const sum = (a: Value, b: Value) => (a as number) + (b as number);

  it('con identidad: el acumulador empieza en la identidad y op se aplica a cada elemento', () => {
    const trace = SimStream.of(1, 2, 3).reduce(0, 'Integer::sum', sum);
    expect(trace.reduction).toEqual({ kind: 'value', value: 6 });
    expect(compact(trace.events)).toEqual([
      'begin',
      'init 0',
      'pull 1',
      'op(0,1)=1',
      'pull 2',
      'op(1,2)=3',
      'pull 3',
      'op(3,3)=6',
      'end []',
    ]);
  });

  it('sin identidad: el primer elemento pasa a ser el acumulador sin llamar a op', () => {
    const op = vi.fn(sum);
    const trace = SimStream.of(1, 2, 3).reduceOptional('Integer::sum', op);
    expect(trace.reduction).toEqual({ kind: 'optional', value: 6 });
    expect(compact(trace.events)).toEqual([
      'begin',
      'pull 1',
      'first 1',
      'pull 2',
      'op(1,2)=3',
      'pull 3',
      'op(3,3)=6',
      'end []',
    ]);
    expect(op).toHaveBeenCalledTimes(2); // n - 1
  });

  it('con identidad se llama a op n veces; sin identidad, n - 1', () => {
    const withIdentity = vi.fn(sum);
    const without = vi.fn(sum);
    SimStream.of(1, 2, 3, 4).reduce(0, 'Integer::sum', withIdentity);
    SimStream.of(1, 2, 3, 4).reduceOptional('Integer::sum', without);
    expect(withIdentity).toHaveBeenCalledTimes(4);
    expect(without).toHaveBeenCalledTimes(3);
  });

  it('stream vacío con identidad devuelve la identidad', () => {
    const trace = SimStream.empty().reduce(0, 'Integer::sum', sum);
    expect(trace.reduction).toEqual({ kind: 'value', value: 0 });
  });

  it('stream vacío sin identidad devuelve Optional.empty', () => {
    const trace = SimStream.empty().reduceOptional('Integer::sum', sum);
    expect(trace.reduction).toEqual({ kind: 'optional', value: null });
    expect(compact(trace.events)).toEqual(['begin', 'end []']);
  });

  it('un solo elemento sin identidad: Optional con ese elemento y op nunca se llama', () => {
    const op = vi.fn(sum);
    const trace = SimStream.of(7).reduceOptional('Integer::sum', op);
    expect(trace.reduction).toEqual({ kind: 'optional', value: 7 });
    expect(op).not.toHaveBeenCalled();
  });

  it('es secuencial de izquierda a derecha: con una resta se nota el orden', () => {
    const minus = (a: Value, b: Value) => (a as number) - (b as number);
    // ((10 - 3) - 2) = 5
    expect(SimStream.of(10, 3, 2).reduceOptional('(a, b) -> a - b', minus).reduction).toEqual({
      kind: 'optional',
      value: 5,
    });
  });

  it('respeta la pereza y el procesamiento elemento a elemento con filter antes', () => {
    const trace = SimStream.of(1, 2, 3, 4)
      .filter('n -> n % 2 == 0', (v) => (v as number) % 2 === 0)
      .reduce(0, 'Integer::sum', sum);
    expect(compact(trace.events).slice(0, 7)).toEqual([
      'begin',
      'init 0',
      'pull 1',
      'filter 1 x',
      'pull 2',
      'filter 2 ok',
      'op(0,2)=2',
    ]);
    expect(trace.reduction).toEqual({ kind: 'value', value: 6 });
  });

  it('el código Java usa reduce en ambos casos', () => {
    expect(SimStream.of(1).reduceDefinition(0, 'Integer::sum', sum).terminal.code).toBe('reduce(0, Integer::sum)');
    expect(SimStream.of(1).reduceOptionalDefinition('Integer::sum', sum).terminal.code).toBe('reduce(Integer::sum)');
  });

  it('toList y forEach no tienen reducción', () => {
    expect(SimStream.of(1).toList().reduction).toBeNull();
  });
});
