import { describe, expect, it, vi } from 'vitest';
import { SimStream } from '@/engine/stream/simulation/stream';
import { printedLines } from '@/engine/stream/simulation/simulate';
import type { Value } from '@/engine/stream/simulation/types';
import { compact } from './testUtils';

// Operaciones que reciben un Consumer: peek (intermedia) y forEach (terminal).

describe('peek y forEach (Consumer)', () => {
  const names = () => SimStream.of('Ana', 'Luis', 'Marta');
  const longName = (v: Value) => String(v).length > 3;

  it('peek no ejecuta su Consumer sin operación terminal', () => {
    const action = vi.fn((v: Value) => `peek: ${v}`);
    const pipeline = names().peek('s -> System.out.println("peek: " + s)', action).filter('s -> s.length() > 3', longName);

    expect(action).not.toHaveBeenCalled();
    pipeline.toList();
    expect(action).toHaveBeenCalledTimes(3);
  });

  it('peek y forEach se intercalan elemento a elemento', () => {
    const trace = names()
      .peek('s -> System.out.println("peek: " + s)', (v) => `peek: ${v}`)
      .filter('s -> s.length() > 3', longName)
      .forEach('s -> System.out.println("forEach: " + s)', (v) => `forEach: ${v}`);

    expect(printedLines(trace.events)).toEqual([
      'peek: Ana',
      'peek: Luis',
      'forEach: Luis',
      'peek: Marta',
      'forEach: Marta',
    ]);
  });

  it('peek deja pasar el mismo elemento sin modificarlo', () => {
    const trace = names().peek('s -> {}', () => '').toList();
    expect(trace.result).toEqual(['Ana', 'Luis', 'Marta']);
  });

  it('forEach es void: la traza no tiene resultado', () => {
    const trace = names().forEach('System.out::println', (v) => String(v));
    expect(trace.result).toEqual([]);
    expect(compact(trace.events).at(-1)).toBe('end []');
    expect(trace.events.filter((e) => e.type === 'consume')).toHaveLength(3);
  });

  it('con limit, peek solo ve los elementos que llegan a leerse', () => {
    const trace = names()
      .peek('s -> System.out.println(s)', (v) => String(v))
      .limit(1)
      .forEach('System.out::println', (v) => `>> ${v}`);
    expect(printedLines(trace.events)).toEqual(['Ana', '>> Ana']);
  });

  it('peek antes de sorted ve todos los elementos antes de que forEach reciba ninguno', () => {
    const trace = SimStream.of(3, 1, 2)
      .peek('n -> System.out.println("visto " + n)', (v) => `visto ${v}`)
      .sorted()
      .forEach('System.out::println', (v) => String(v));
    expect(printedLines(trace.events)).toEqual(['visto 3', 'visto 1', 'visto 2', '1', '2', '3']);
  });
});
