import { describe, expect, it, vi } from 'vitest';
import { SimStream } from '@/engine/stream/simulation/stream';
import { Collectors, formatCollection } from '@/engine/stream/collectors/collectors';
import type { Value } from '@/engine/stream/simulation/types';
import { compact } from './testUtils';

// collect(Collector): groupingBy, partitioningBy, joining y toMap.

const length = (v: Value) => String(v).length;
const printed = (t: { collection: Parameters<typeof formatCollection>[0] | null }) =>
  t.collection ? formatCollection(t.collection) : null;

describe('collect: modelo de ReduceOps.makeRef(collector)', () => {
  it('es perezoso: el supplier se llama al invocar collect, antes de leer el primer elemento', () => {
    const classifier = vi.fn(length);
    const def = SimStream.of('Ana').collectDefinition(Collectors.groupingBy('String::length', classifier));
    expect(classifier).not.toHaveBeenCalled();
    expect(def.terminal.code).toBe('collect(Collectors.groupingBy(String::length))');
  });

  it('procesa elemento a elemento: cada uno llega al accumulator antes de leer el siguiente', () => {
    const t = SimStream.of('Ana', 'Luis', 'Bea')
      .filter('s -> s.length() > 2', (s) => length(s) > 2)
      .collect(Collectors.groupingBy('String::length', length));
    expect(compact(t.events)).toEqual([
      'begin',
      'supplier',
      'pull Ana',
      'filter Ana ok',
      'acc Ana: group 3 new',
      'pull Luis',
      'filter Luis ok',
      'acc Luis: group 4 new',
      'pull Bea',
      'filter Bea ok',
      'acc Bea: group 3',
      'end []',
    ]);
  });
});

describe('groupingBy', () => {
  it('agrupa en listas que conservan el orden de llegada', () => {
    const t = SimStream.of('Ana', 'Luis', 'Bea', 'Marta').collect(Collectors.groupingBy('String::length', length));
    expect(printed(t)).toBe('{3=[Ana, Bea], 4=[Luis], 5=[Marta]}');
  });

  it('con counting() cuenta los elementos de cada grupo', () => {
    const t = SimStream.of('Ana', 'Luis', 'Bea').collect(
      Collectors.groupingBy('String::length', length, 'counting'),
    );
    expect(t.definition.terminal.code).toBe('collect(Collectors.groupingBy(String::length, Collectors.counting()))');
    expect(printed(t)).toBe('{3=2, 4=1}');
  });

  it('el resultado sale en el orden del HashMap, no en el de inserción', () => {
    // Comprobado con la JVM: {17=[17], 1=[1]} (computeIfAbsent inserta al principio de la cubeta).
    const t = SimStream.of(1, 17).collect(Collectors.groupingBy('n -> n', (n) => n));
    expect(printed(t)).toBe('{17=[17], 1=[1]}');
  });

  it('un stream vacío da un mapa vacío', () => {
    expect(printed(SimStream.empty().collect(Collectors.groupingBy('n -> n % 3', (n) => (n as number) % 3)))).toBe('{}');
  });
});

describe('partitioningBy', () => {
  it('siempre tiene las claves false y true, en ese orden, aunque una quede vacía', () => {
    const t = SimStream.of(1, 3).collect(Collectors.partitioningBy('n -> n > 4', (n) => (n as number) > 4));
    expect(printed(t)).toBe('{false=[1, 3], true=[]}');
    expect(t.events[1]).toMatchObject({ type: 'collector-init', state: { kind: 'map', entries: [{ key: false }, { key: true }] } });
  });

  it('reparte cada elemento según el predicado', () => {
    const t = SimStream.of(5, 3, 8, 1).collect(Collectors.partitioningBy('n -> n > 4', (n) => (n as number) > 4));
    expect(compact(t.events).filter((e) => e.startsWith('acc'))).toEqual([
      'acc 5: partition true',
      'acc 3: partition false',
      'acc 8: partition true',
      'acc 1: partition false',
    ]);
    expect(printed(t)).toBe('{false=[3, 1], true=[5, 8]}');
  });
});

describe('joining', () => {
  it('pone el delimitador entre elementos, no delante del primero', () => {
    const t = SimStream.of('Ana', 'Luis', 'Bea').collect(Collectors.joining(', '));
    expect(compact(t.events)).toContain('acc Ana: join first');
    expect(compact(t.events)).toContain('acc Luis: join');
    expect(t.collection).toEqual({ kind: 'text', text: 'Ana, Luis, Bea', finished: true });
  });

  it('el finisher añade prefijo y sufijo al final, también con el stream vacío', () => {
    const t = SimStream.of('Ana', 'Luis').collect(Collectors.joining(', ', '[', ']'));
    expect(t.definition.terminal.code).toBe('collect(Collectors.joining(", ", "[", "]"))');
    expect(compact(t.events).slice(-2)).toEqual(['finisher [Ana, Luis]', 'end []']);
    expect(printed(SimStream.empty('String').collect(Collectors.joining(', ', '[', ']')))).toBe('[]');
  });

  it('joining() sin argumentos lo pega todo', () => {
    expect(printed(SimStream.of('a', 'b', 'c').collect(Collectors.joining()))).toBe('abc');
    expect(Collectors.joining().code).toBe('Collectors.joining()');
  });

  it('con un Stream<Integer> no compilaría', () => {
    expect(() => SimStream.of(1, 2).collect(Collectors.joining(', '))).toThrow(TypeError);
  });
});

describe('toMap', () => {
  const upper = (v: Value) => String(v).toUpperCase();

  it('guarda clave → valor', () => {
    const t = SimStream.of('Ana', 'Luis').collect(Collectors.toMap('s -> s', (s) => s, 'String::length', length));
    expect(t.definition.terminal.code).toBe('collect(Collectors.toMap(s -> s, String::length))');
    expect(printed(t)).toBe('{Ana=3, Luis=4}');
  });

  it('una clave repetida sin merge lanza IllegalStateException y corta el stream', () => {
    const t = SimStream.of('Ana', 'Bea', 'Luis', 'Mo').collect(
      Collectors.toMap('String::length', length, 's -> s', (s) => s),
    );
    const message = 'java.lang.IllegalStateException: Duplicate key 3 (attempted merging values Ana and Bea)';
    expect(compact(t.events)).toEqual([
      'begin',
      'supplier',
      'pull Ana',
      'acc Ana: put 3=Ana',
      'pull Bea',
      `throw Bea: ${message}`,
    ]);
    expect(t.exception).toBe(message);
    expect(t.collection).toBeNull();
  });

  it('con función de merge combina los valores de la clave repetida', () => {
    const t = SimStream.of('Ana', 'Bea', 'Luis').collect(
      Collectors.toMap('String::length', length, 's -> 1', () => 1, {
        code: 'Integer::sum',
        fn: (a, b) => (a as number) + (b as number),
      }),
    );
    expect(compact(t.events)).toContain('acc Bea: merge 3: (1,1)=2');
    expect(printed(t)).toBe('{3=2, 4=1}');
  });

  it('las claves pueden ser String y salen en el orden del HashMap', () => {
    const t = SimStream.of('Luis', 'Ana').collect(Collectors.toMap('s -> s.toUpperCase()', upper, 'String::length', length));
    // Comprobado con la JVM: el orden depende del hashCode de cada clave, no de cuándo llegó.
    expect(printed(t)).toBe('{LUIS=4, ANA=3}');
  });
});
