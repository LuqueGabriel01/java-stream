import { describe, expect, it } from 'vitest';
import { methodRefDeclaration, methodRefKinds } from './methodRefs';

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
