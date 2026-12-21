import { describe, expect, it } from 'vitest';
import { isCorrect, quizItems, score } from './quiz';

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
