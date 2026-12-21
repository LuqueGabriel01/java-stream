import { describe, expect, it } from 'vitest';
import { codeAt, predicateDesugaring as d, renderStep } from './desugar';

describe('de clase anónima a lambda', () => {
  it('cada paso produce exactamente el código Java esperado', () => {
    expect(codeAt(d, 0)).toBe(
      [
        'Predicate<Integer> esPar = new Predicate<Integer>() {',
        '    @Override',
        '    public boolean test(Integer n) {',
        '        return n % 2 == 0;',
        '    }',
        '};',
      ].join('\n'),
    );
    expect(codeAt(d, 1)).toBe('Predicate<Integer> esPar = (Integer n) -> {\n    return n % 2 == 0;\n};');
    expect(codeAt(d, 2)).toBe('Predicate<Integer> esPar = (n) -> {\n    return n % 2 == 0;\n};');
    expect(codeAt(d, 3)).toBe('Predicate<Integer> esPar = (n) -> n % 2 == 0;');
    expect(codeAt(d, 4)).toBe('Predicate<Integer> esPar = n -> n % 2 == 0;');
  });

  it('cada paso cambia algo respecto al anterior', () => {
    for (let s = 1; s < d.steps.length; s++) {
      expect(codeAt(d, s), `paso ${s}`).not.toBe(codeAt(d, s - 1));
    }
  });

  it('lo marcado como "sobra" en un paso desaparece en el siguiente', () => {
    for (let s = 0; s < d.steps.length - 1; s++) {
      const removing = renderStep(d, s).filter((f) => f.state === 'removing');
      expect(removing.length, `paso ${s}`).toBeGreaterThan(0);
      const nextCount = renderStep(d, s + 1).length;
      const keptCount = renderStep(d, s).length - removing.length;
      const added = renderStep(d, s + 1).filter((f) => f.state === 'added').length;
      expect(nextCount).toBe(keptCount + added);
    }
  });

  it('el último paso no marca nada para quitar', () => {
    const last = d.steps.length - 1;
    expect(renderStep(d, last).some((f) => f.state === 'removing')).toBe(false);
  });

  it('el paso 1 añade la flecha', () => {
    expect(renderStep(d, 1).filter((f) => f.state === 'added').map((f) => f.text)).toEqual([' ->']);
  });

  it('el paso 0 no marca nada como nuevo', () => {
    expect(renderStep(d, 0).some((f) => f.state === 'added')).toBe(false);
  });

  it('rechaza pasos fuera de rango', () => {
    expect(() => renderStep(d, -1)).toThrow(RangeError);
    expect(() => renderStep(d, d.steps.length)).toThrow(RangeError);
  });
});
