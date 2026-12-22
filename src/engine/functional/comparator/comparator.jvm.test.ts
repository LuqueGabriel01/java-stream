/**
 * Comparator contra la JVM real: cada ejemplo de la lección con cada par de pruebas (valor exacto de
 * compare, no solo el signo) y ordenando la lista de la lección. También las afirmaciones de la
 * página sobre el desbordamiento de `(a, b) -> a - b`. Si no hay JDK, se salta en local; en CI es obligatorio.
 */
import { describe, expect, it } from 'vitest';
import { hasJava, requireJava, runCases } from '@/engine/testing/jvm';
import { COMPARATOR_LIST, COMPARATOR_PAIRS, comparatorExamples, sortWith } from './comparator';

const list = (xs: readonly string[]) => `List.of(${xs.map((x) => `"${x}"`).join(', ')})`;

it.runIf(requireJava)('en CI hay JDK disponible', () => {
  expect(hasJava).toBe(true);
});

describe.skipIf(!hasJava)('Comparator coincide con la JVM real', () => {
  it('compare() y la ordenación de cada ejemplo', { timeout: 120_000 }, () => {
    const cases: { key: string; body: string; expected: string[] }[] = Object.values(comparatorExamples).map((ex) => ({
      key: ex.id,
      body: [
        `    ${ex.declaration}`,
        ...COMPARATOR_PAIRS.map(([a, b]) => `    System.out.println(${ex.variable}.compare("${a}", "${b}"));`),
        `    List<String> l = new ArrayList<>(${list(COMPARATOR_LIST)});`,
        `    l.sort(${ex.variable});`,
        '    System.out.println(l);',
      ].join('\n'),
      expected: [
        ...COMPARATOR_PAIRS.map(([a, b]) => String(ex.comparator.compare(a, b).result)),
        `[${sortWith(ex.comparator, COMPARATOR_LIST).join(', ')}]`,
      ],
    }));

    // Lo que la página afirma sobre restar en un Comparator.
    cases.push({
      key: 'resta-desborda',
      body: [
        '    Comparator<Integer> restando = (a, b) -> a - b;',
        '    System.out.println(restando.compare(Integer.MIN_VALUE, 1));',
        '    System.out.println(Integer.compare(Integer.MIN_VALUE, 1));',
      ].join('\n'),
      expected: ['2147483647', '-1'],
    });

    const jvm = runCases('ComparatorJvm', cases, ['java.util.*']);
    expect(jvm.compileErrors).toBe('');
    expect(jvm.runErrors).toBe('');
    cases.forEach((c, i) => expect(jvm.outputs[i], c.key).toEqual(c.expected));
  });
});
