import { describe, expect, it } from 'vitest';
import { associativity, binaryCallCode, binaryOpExamples, commutativity } from './binaryOperator';

const { sum, max, concat, subtract } = binaryOpExamples;

describe('BinaryOperator.apply', () => {
  it('combina dos valores del mismo tipo en uno', () => {
    expect(sum.apply(3, 4)).toBe(7);
    expect(max.apply(3, 7)).toBe(7);
    expect(concat.apply('Ana', 'Luis')).toBe('Ana, Luis');
    expect(subtract.apply(10, 3)).toBe(7);
  });

  it('genera la declaración y la llamada Java', () => {
    expect(sum.declaration).toBe('BinaryOperator<Integer> suma = Integer::sum;');
    expect(concat.declaration).toBe('BinaryOperator<String> unir = (a, b) -> a + ", " + b;');
    expect(binaryCallCode(concat, 'Ana', 'Luis')).toBe('String r = unir.apply("Ana", "Luis");');
  });

  it('las entradas de cada ejemplo son del tipo del operador', () => {
    for (const ex of Object.values(binaryOpExamples)) {
      const expected = ex.javaType === 'String' ? 'string' : 'number';
      for (const v of [...ex.pairs.flat(), ...ex.triple]) expect(typeof v).toBe(expected);
    }
  });
});

describe('asociatividad', () => {
  it('suma, max y concatenación son asociativas', () => {
    expect(associativity(sum).associative).toBe(true);
    expect(associativity(max).associative).toBe(true);
    expect(associativity(concat).associative).toBe(true);
  });

  it('la resta no lo es: (10 - 3) - 2 = 5 pero 10 - (3 - 2) = 9', () => {
    const r = associativity(subtract);
    expect(r.associative).toBe(false);
    expect(r.left.value).toBe(5);
    expect(r.right.value).toBe(9);
  });

  it('describe las dos agrupaciones paso a paso', () => {
    const r = associativity(subtract);
    expect(r.left.code).toBe('resta(resta(10, 3), 2)');
    expect(r.left.steps).toEqual(['resta(10, 3) = 7', 'resta(7, 2) = 5']);
    expect(r.right.code).toBe('resta(10, resta(3, 2))');
    expect(r.right.steps).toEqual(['resta(3, 2) = 1', 'resta(10, 1) = 9']);
  });
});

describe('conmutatividad', () => {
  it('suma y max son conmutativas', () => {
    expect(commutativity(sum, 3, 4).commutative).toBe(true);
    expect(commutativity(max, 3, 7).commutative).toBe(true);
  });

  it('concatenar es asociativa pero NO conmutativa', () => {
    expect(associativity(concat).associative).toBe(true);
    const c = commutativity(concat, 'Ana', 'Luis');
    expect(c.commutative).toBe(false);
    expect([c.ab, c.ba]).toEqual(['Ana, Luis', 'Luis, Ana']);
  });

  it('restar no es conmutativa', () => {
    expect(commutativity(subtract, 10, 3)).toEqual({ ab: 7, ba: -7, commutative: false });
  });
});
