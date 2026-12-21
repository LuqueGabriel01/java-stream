import { describe, expect, it } from 'vitest';
import {
  andThen,
  applyCallCode,
  compose,
  doble,
  esPar,
  functionExamples,
  identity,
  longitud,
  masUno,
} from './function';

const order = (f: ReturnType<typeof andThen>, x: number | string) => f.apply(x).steps.map((s) => s.code);

describe('Function básica', () => {
  it('puede cambiar de tipo: String → Integer', () => {
    expect(longitud.apply('Marta').result).toBe(5);
    expect(longitud.inType).toBe('String');
    expect(longitud.outType).toBe('Integer');
  });

  it('registra la aplicación con el código Java', () => {
    expect(longitud.apply('').steps).toEqual([{ code: 'longitud.apply("")', fn: 'longitud', input: '', output: 0 }]);
  });
});

describe('andThen vs compose', () => {
  it('andThen aplica primero la función de la izquierda', () => {
    const f = andThen(doble, masUno);
    expect(f.apply(3).result).toBe(7); // (3 * 2) + 1
    expect(order(f, 3)).toEqual(['doble.apply(3)', 'masUno.apply(6)']);
  });

  it('compose aplica primero la función del argumento', () => {
    const f = compose(doble, masUno);
    expect(f.apply(3).result).toBe(8); // (3 + 1) * 2
    expect(order(f, 3)).toEqual(['masUno.apply(3)', 'doble.apply(4)']);
  });

  it('f.compose(g) equivale a g.andThen(f)', () => {
    for (const x of [0, 3, 10]) {
      expect(compose(doble, masUno).apply(x).result).toBe(andThen(masUno, doble).apply(x).result);
    }
  });

  it('genera el código Java de la composición', () => {
    expect(andThen(doble, masUno).code).toBe('doble.andThen(masUno)');
    expect(compose(doble, masUno).code).toBe('doble.compose(masUno)');
  });
});

describe('tipos al encadenar', () => {
  it('andThen propaga los tipos: String → Integer → Boolean', () => {
    const f = andThen(longitud, esPar);
    expect([f.inType, f.outType]).toEqual(['String', 'Boolean']);
    expect(f.apply('Luis').result).toBe(true);
    expect(f.apply('Ana').result).toBe(false);
  });

  it('compose toma el tipo de entrada de la función interna', () => {
    const f = compose(esPar, longitud);
    expect([f.inType, f.outType]).toEqual(['String', 'Boolean']);
  });

  it('rechaza composiciones con tipos incompatibles (como el compilador)', () => {
    expect(() => andThen(esPar, doble)).toThrow(/incompatible types/);
    expect(() => compose(longitud, doble)).toThrow(/incompatible types/);
  });

  it('se puede anidar', () => {
    const f = andThen(andThen(longitud, doble), masUno);
    expect(f.code).toBe('longitud.andThen(doble).andThen(masUno)');
    expect(f.apply('Ana').result).toBe(7);
    expect(f.apply('Ana').steps).toHaveLength(3);
  });
});

describe('identity', () => {
  it('devuelve exactamente lo que recibe', () => {
    expect(identity('String').apply('Ana').result).toBe('Ana');
    expect(andThen(identity('String'), longitud).apply('Ana').result).toBe(3);
  });
});

describe('ejemplos de la lección', () => {
  it('declaraciones con los tipos genéricos correctos', () => {
    expect(functionExamples.length.declaration).toBe('Function<String, Integer> longitud = String::length;');
    expect(functionExamples.types.declaration).toBe('Function<String, Boolean> longitudPar = longitud.andThen(esPar);');
  });

  it('código de la llamada con el tipo de retorno', () => {
    expect(applyCallCode(functionExamples.types, 'Ana')).toBe('Boolean r = longitudPar.apply("Ana");');
  });

  it('todas las entradas de cada ejemplo son del tipo que acepta su función', () => {
    for (const ex of Object.values(functionExamples)) {
      const expected = ex.fn.inType === 'String' ? 'string' : 'number';
      for (const input of ex.inputs) expect(typeof input).toBe(expected);
    }
  });
});
