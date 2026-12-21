import { describe, expect, it } from 'vitest';
import {
  CAPTURE_ERROR,
  captureScenarios,
  isCorrect,
  methodRefDeclaration,
  methodRefKinds,
  quizItems,
  score,
} from './lambdaContent';

describe('test ¿compila?', () => {
  it('los ids son únicos y todos tienen explicación', () => {
    expect(new Set(quizItems.map((q) => q.id)).size).toBe(quizItems.length);
    for (const q of quizItems) expect(q.explanation.length, q.id).toBeGreaterThan(20);
  });

  it('mezcla lambdas que compilan y que no (no se acierta respondiendo siempre lo mismo)', () => {
    const ok = quizItems.filter((q) => q.compiles).length;
    expect(ok).toBeGreaterThan(2);
    expect(quizItems.length - ok).toBeGreaterThan(2);
  });

  it('cada línea declara su tipo destino, salvo el caso de var', () => {
    for (const q of quizItems) {
      if (q.id === 'var-lambda') continue;
      expect(q.code, q.id).toMatch(/^(Function|BinaryOperator|Supplier|Consumer)</);
    }
  });

  it('isCorrect compara con la respuesta real', () => {
    const item = quizItems.find((q) => q.id === 'var-lambda')!;
    expect(isCorrect(item, false)).toBe(true);
    expect(isCorrect(item, true)).toBe(false);
  });

  it('score cuenta solo las preguntas respondidas', () => {
    expect(score(quizItems, {})).toEqual({ answered: 0, correct: 0, total: quizItems.length });
    expect(score(quizItems, { 'one-param': true, 'var-lambda': true })).toEqual({
      answered: 2,
      correct: 1,
      total: quizItems.length,
    });
  });
});

describe('variables capturadas', () => {
  it('los que no compilan muestran el error real de javac y una alternativa', () => {
    for (const s of captureScenarios.filter((c) => !c.compiles)) {
      expect(s.error, s.id).toBe(CAPTURE_ERROR);
      expect(s.fix, s.id).toBeTruthy();
    }
  });

  it('hay al menos un caso que sí compila', () => {
    expect(captureScenarios.some((s) => s.compiles)).toBe(true);
  });
});

describe('referencias a método', () => {
  it('cubre los cuatro tipos', () => {
    expect(methodRefKinds.map((m) => m.id)).toEqual(['static', 'bound', 'unbound', 'constructor']);
  });

  it('la lambda equivalente llama al mismo método', () => {
    for (const m of methodRefKinds) {
      const method = m.reference.split('::')[1]!;
      expect(m.lambda, m.id).toContain(method === 'new' ? 'new ' : `${method}(`);
    }
  });

  it('genera la declaración con una u otra forma', () => {
    const length = methodRefKinds.find((m) => m.id === 'unbound')!;
    expect(methodRefDeclaration(length, false)).toBe('Function<String, Integer> f =\n        String::length;');
    expect(methodRefDeclaration(length, true)).toBe('Function<String, Integer> f =\n        s -> s.length();');
  });
});
