import { describe, expect, it } from 'vitest';
import {
  COMPARATOR_LIST,
  comparatorExamples,
  comparingInt,
  javaStringCompare,
  meaning,
  naturalOrder,
  reversed,
  reverseOrder,
  sortWith,
  thenComparing,
} from './comparator';

const byLength = comparingInt('String::length', (s) => s.length);

describe('String.compareTo como en Java', () => {
  it('devuelve la diferencia del primer carácter distinto, no solo -1/0/1', () => {
    expect(javaStringCompare('Ana', 'Luis')).toBe('A'.charCodeAt(0) - 'L'.charCodeAt(0)); // -11
    expect(javaStringCompare('Ana', 'Luis')).toBe(-11);
  });

  it('si uno es prefijo del otro, devuelve la diferencia de longitudes', () => {
    expect(javaStringCompare('Mo', 'Moto')).toBe(-2);
    expect(javaStringCompare('Ana', 'Ana')).toBe(0);
  });

  it('las mayúsculas van antes que las minúsculas', () => {
    expect(javaStringCompare('Ana', 'ana')).toBe(-32);
  });
});

describe('composición', () => {
  it('comparing compara claves con Integer.compare (-1, 0, 1)', () => {
    expect(byLength.compare('Ana', 'Marta').result).toBe(-1);
    expect(byLength.compare('Ana', 'Bea').result).toBe(0);
  });

  it('thenComparing solo desempata si el primero da 0', () => {
    const c = thenComparing(byLength, naturalOrder);
    expect(c.compare('Bea', 'Ana').result).toBe(1); // misma longitud → alfabético
    const decided = c.compare('Mo', 'Ana');
    expect(decided.result).toBe(-1);
    expect(decided.steps.at(-1)).toMatchObject({ kind: 'skip' });
  });

  it('reversed intercambia o1 y o2', () => {
    expect(reversed(byLength).compare('Ana', 'Marta').result).toBe(1);
    expect(reverseOrder.compare('Ana', 'Luis').result).toBe(11);
  });

  it('genera el código Java de la composición', () => {
    expect(comparatorExamples.lengthThenName.declaration).toBe(
      'Comparator<String> porLongitudYNombre = Comparator.comparing(String::length).thenComparing(Comparator.naturalOrder());',
    );
    expect(comparatorExamples.longestFirst.comparator.code).toBe('Comparator.comparing(String::length).reversed()');
  });

  it('meaning traduce el signo', () => {
    expect([meaning(-11), meaning(0), meaning(3)]).toEqual(['before', 'tie', 'after']);
  });
});

describe('ordenar', () => {
  it('es estable: los empates conservan el orden original', () => {
    // "Ana" y "Bea" (3 letras) y "Luis"… : Ana va antes que Bea porque estaba antes en la lista.
    expect(sortWith(byLength, COMPARATOR_LIST)).toEqual(['Mo', 'Ana', 'Bea', 'Luis', 'Marta']);
  });

  it('cada ejemplo ordena la lista de la lección', () => {
    const sorted = Object.fromEntries(
      Object.values(comparatorExamples).map((ex) => [ex.id, sortWith(ex.comparator, COMPARATOR_LIST)]),
    );
    expect(sorted).toEqual({
      natural: ['Ana', 'Bea', 'Luis', 'Marta', 'Mo'],
      reverse: ['Mo', 'Marta', 'Luis', 'Bea', 'Ana'],
      length: ['Mo', 'Ana', 'Bea', 'Luis', 'Marta'],
      lengthThenName: ['Mo', 'Ana', 'Bea', 'Luis', 'Marta'],
      longestFirst: ['Marta', 'Luis', 'Ana', 'Bea', 'Mo'],
    });
  });
});
