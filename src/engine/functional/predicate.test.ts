import { describe, expect, it, vi } from 'vitest';
import {
  PREDICATE_INPUTS,
  and,
  empiezaPorM,
  largo,
  leaf,
  negate,
  or,
  predicateExamples,
  testCallCode,
} from './predicate';

const outcomes = (p: ReturnType<typeof and>, t: string) => p.evaluate(t).steps.map((s) => `${s.code}=${s.outcome}`);

describe('Predicate básico', () => {
  it('devuelve un boolean según la condición', () => {
    expect(PREDICATE_INPUTS.map((s) => largo.evaluate(s).result)).toEqual([false, true, true, false]);
  });

  it('registra la evaluación con el código Java', () => {
    expect(outcomes(largo, 'Ana')).toEqual(['largo.test("Ana")=false']);
  });
});

describe('and (cortocircuito como &&)', () => {
  const p = and(largo, empiezaPorM);

  it('tabla de verdad', () => {
    expect(PREDICATE_INPUTS.map((s) => p.evaluate(s).result)).toEqual([false, false, true, false]);
  });

  it('si el primero es false, el segundo no se evalúa', () => {
    expect(outcomes(p, 'Mo')).toEqual(['largo.test("Mo")=false', 'empiezaPorM.test("Mo")=skipped']);
  });

  it('si el primero es true, evalúa también el segundo', () => {
    expect(outcomes(p, 'Luis')).toEqual(['largo.test("Luis")=true', 'empiezaPorM.test("Luis")=false']);
  });

  it('no llama de verdad a la función saltada', () => {
    const spy = vi.fn(() => true);
    and(leaf('f', () => false), leaf('g', spy)).evaluate('x');
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('or (cortocircuito como ||)', () => {
  const p = or(largo, empiezaPorM);

  it('tabla de verdad', () => {
    expect(PREDICATE_INPUTS.map((s) => p.evaluate(s).result)).toEqual([false, true, true, true]);
  });

  it('si el primero es true, el segundo no se evalúa', () => {
    expect(outcomes(p, 'Luis')).toEqual(['largo.test("Luis")=true', 'empiezaPorM.test("Luis")=skipped']);
  });

  it('si el primero es false, decide el segundo', () => {
    expect(outcomes(p, 'Mo')).toEqual(['largo.test("Mo")=false', 'empiezaPorM.test("Mo")=true']);
  });
});

describe('negate', () => {
  it('invierte el resultado y añade un paso de negación', () => {
    const p = negate(largo);
    expect(p.evaluate('Ana').result).toBe(true);
    expect(outcomes(p, 'Ana')).toEqual(['largo.test("Ana")=false', '!false=true']);
  });

  it('no modifica el predicado original', () => {
    negate(largo);
    expect(largo.evaluate('Ana').result).toBe(false);
  });
});

describe('composición anidada', () => {
  it('genera el código Java y salta todas las hojas del lado no evaluado', () => {
    const p = and(largo, or(empiezaPorM, leaf('terminaEnA', (s) => s.endsWith('a'))));
    expect(p.code).toBe('largo.and(empiezaPorM.or(terminaEnA))');
    expect(outcomes(p, 'Mo')).toEqual([
      'largo.test("Mo")=false',
      'empiezaPorM.test("Mo")=skipped',
      'terminaEnA.test("Mo")=skipped',
    ]);
  });
});

describe('ejemplos de la lección', () => {
  it('declaraciones Java', () => {
    expect(predicateExamples.and.declaration).toBe('Predicate<String> largoYConM = largo.and(empiezaPorM);');
    expect(predicateExamples.lambda.declaration).toBe('Predicate<String> largo = s -> s.length() > 3;');
  });

  it('código de la llamada', () => {
    expect(testCallCode(predicateExamples.negate, 'Mo')).toBe('boolean r = corto.test("Mo");');
  });

  it('los valores de prueba cubren las cuatro combinaciones de largo × empiezaPorM', () => {
    const combos = new Set(PREDICATE_INPUTS.map((s) => `${largo.evaluate(s).result}-${empiezaPorM.evaluate(s).result}`));
    expect(combos.size).toBe(4);
  });
});
