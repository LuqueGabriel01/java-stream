import { describe, expect, it, vi } from 'vitest';
import { SimStream } from '@/engine/stream/simulation/stream';
import { printedLines } from '@/engine/stream/simulation/simulate';
import type { Value } from '@/engine/stream/simulation/types';
import { snapshotAt } from '@/engine/stream/presentation/snapshot';
import { compact } from './testUtils';

// flatMap: cada elemento se convierte en un stream interno cuyos elementos siguen por el pipeline.

const dup = (n: Value) => [n, (n as number) * 10];
const split = (s: Value) => String(s).split(',');

describe('flatMap', () => {
  it('es perezoso: el mapper no se ejecuta sin operación terminal', () => {
    const mapper = vi.fn(dup);
    const pipeline = SimStream.of(1, 2).flatMap('n -> Stream.of(n, n * 10)', mapper);
    expect(mapper).not.toHaveBeenCalled();
    pipeline.toList();
    expect(mapper).toHaveBeenCalledTimes(2);
  });

  it('aplana: cada elemento puede producir varios', () => {
    const t = SimStream.of('Ana,Luis', 'Marta').flatMap('s -> Arrays.stream(s.split(","))', split).toList();
    expect(t.result).toEqual(['Ana', 'Luis', 'Marta']);
  });

  it('todo el stream interno recorre el pipeline antes de leer el siguiente elemento de la fuente', () => {
    const t = SimStream.of(1, 2)
      .flatMap('n -> Stream.of(n, n * 10)', dup)
      .map('n -> n + 1', (n) => (n as number) + 1)
      .toList();
    expect(compact(t.events)).toEqual([
      'begin',
      'pull 1',
      'flatMap 1->[1,10]',
      'emit 1',
      'map 1->2',
      'collect 2',
      'emit 10',
      'map 10->11',
      'collect 11',
      'pull 2',
      'flatMap 2->[2,20]',
      'emit 2',
      'map 2->3',
      'collect 3',
      'emit 20',
      'map 20->21',
      'collect 21',
      'end [2,11,3,21]',
    ]);
  });

  it('un stream interno vacío hace de filtro: de ese elemento no sale nada', () => {
    const t = SimStream.of(1, 2, 3, 4)
      .flatMap('n -> n % 2 == 0 ? Stream.of(n) : Stream.empty()', (n) => ((n as number) % 2 === 0 ? [n] : []))
      .toList();
    expect(t.result).toEqual([2, 4]);
    expect(compact(t.events)).toContain('flatMap 1->[]');
  });

  it('con limit detrás corta el stream interno (Java 10+, JDK-8075939)', () => {
    const mapper = vi.fn((n: Value) => [n, (n as number) * 10, (n as number) * 100]);
    const t = SimStream.of(1, 2, 3).flatMap('n -> Stream.of(n, n * 10, n * 100)', mapper).limit(2).toList();
    expect(t.result).toEqual([1, 10]);
    // No llega a entregar el 100, y la fuente deja de leer: solo se aplicó el mapper al 1.
    expect(compact(t.events)).toEqual([
      'begin',
      'pull 1',
      'flatMap 1->[1,10,100]',
      'emit 1',
      'limit 1 ok',
      'collect 1',
      'emit 10',
      'limit 10 ok',
      'collect 10',
      'cancel@0',
      'cancel@-1',
      'end [1,10]',
    ]);
    expect(mapper).toHaveBeenCalledTimes(1);
  });

  it('sin cortocircuito entrega todo el stream interno (no comprueba la cancelación)', () => {
    const t = SimStream.of(1).flatMap('n -> Stream.of(n, n * 10)', dup).toList();
    expect(t.events.some((e) => e.type === 'cancel')).toBe(false);
  });

  it('peek antes de flatMap ve los elementos originales; peek después, los aplanados', () => {
    const t = SimStream.of('a,b', 'c')
      .peek('s -> System.out.println("antes: " + s)', (s) => `antes: ${s}`)
      .flatMap('s -> Arrays.stream(s.split(","))', split)
      .peek('s -> System.out.println("después: " + s)', (s) => `después: ${s}`)
      .toList();
    expect(printedLines(t.events)).toEqual(['antes: a,b', 'después: a', 'después: b', 'antes: c', 'después: c']);
  });

  it('los elementos creados por flatMap tienen identificadores únicos (también con dos flatMap)', () => {
    const t = SimStream.of(1, 2).flatMap('n -> Stream.of(n, n * 10)', dup).flatMap('n -> Stream.of(n, n * 10)', dup).toList();
    const ids = t.events.flatMap((e) => (e.type === 'collect' ? [e.item.id] : []));
    expect(t.result).toEqual([1, 10, 10, 100, 2, 20, 20, 200]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('el visor muestra lo que le queda por entregar del stream interno', () => {
    const t = SimStream.of(1).flatMap('n -> Stream.of(n, n * 10)', dup).toList();
    const afterExpand = t.events.findIndex((e) => e.type === 'flatMap') + 1;
    expect(snapshotAt(t, afterExpand).buffers.get(0)?.map((i) => i.value)).toEqual([1, 10]);
    expect(snapshotAt(t, afterExpand).token).toMatchObject({ status: 'expanded', count: 2 });
    expect(snapshotAt(t, afterExpand + 1).buffers.get(0)?.map((i) => i.value)).toEqual([10]);
  });
});
