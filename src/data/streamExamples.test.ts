import { describe, expect, it } from 'vitest';
import { examples, type ExampleId } from './streamExamples';
import { operations } from './operations';
import { formatCollection, printedLines } from '@/engine/stream';

const pulls = (id: ExampleId) => examples[id].run().events.filter((e) => e.type === 'pull').length;
/** Lo que imprimiría `System.out.println(result)` tras un collect. */
const collected = (id: ExampleId) => {
  const c = examples[id].run().collection;
  return c ? formatCollection(c) : null;
};

describe('registro de ejemplos', () => {
  it('todos los ejemplos se ejecutan y terminan con un evento end (o throw si lanzan excepción)', () => {
    for (const [id, example] of Object.entries(examples)) {
      const trace = example.run();
      expect(trace.events.at(-1)?.type, id).toBe(trace.exception ? 'throw' : 'end');
    }
  });

  it('todas las variantes de la sección Operaciones apuntan a ejemplos existentes', () => {
    for (const op of operations) {
      const groups = [op.variants, ...(op.sections ?? []).map((s) => s.variants)].filter((g) => g.length > 0);
      expect(groups.length, `${op.slug}: necesita al menos un visor`).toBeGreaterThan(0);
      for (const v of groups.flat()) expect(examples[v.id], `${op.slug} → ${v.id}`).toBeDefined();
    }
  });

  it('cada apartado de una página tiene ejemplos', () => {
    for (const op of operations) {
      for (const s of op.sections ?? []) expect(s.variants.length, `${op.slug}#${s.id}`).toBeGreaterThan(0);
    }
  });

  it('los slugs de las operaciones son únicos', () => {
    const slugs = operations.map((op) => op.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

// Lo que afirma cada página tiene que verse en su ejemplo.
describe('los ejemplos muestran lo que explica su página', () => {
  it('filter → limit(2) corta la fuente: lee 4 de 8 elementos', () => {
    expect(examples['filter-limit'].run().result).toEqual([2, 4]);
    expect(pulls('filter-limit')).toBe(4);
  });

  it('sorted().limit(2) lee los 5 elementos', () => {
    expect(examples['sorted-limit'].run().result).toEqual([1, 2]);
    expect(pulls('sorted-limit')).toBe(5);
  });

  it('limit(3).sorted() solo lee y ordena los 3 primeros', () => {
    expect(examples['limit-sorted'].run().result).toEqual([1, 3, 5]);
    expect(pulls('limit-sorted')).toBe(3);
  });

  it('sorted acumula en su buffer antes de emitir', () => {
    const types = examples['sorted-map'].run().events.map((e) => e.type);
    expect(types.indexOf('sort')).toBeGreaterThan(types.lastIndexOf('buffer'));
    expect(types.indexOf('map')).toBeGreaterThan(types.indexOf('sort'));
  });

  it('forEach imprime cada elemento en orden y no devuelve resultado', () => {
    const trace = examples['filter-forEach'].run();
    expect(printedLines(trace.events)).toEqual(['Hola, Luis', 'Hola, Marta']);
    expect(trace.result).toEqual([]);
    expect(trace.reduction).toBeNull();
  });

  it('peek ve todos los elementos, también los que el filtro descarta', () => {
    const trace = examples['peek-filter-toList'].run();
    expect(printedLines(trace.events)).toEqual(['visto: Ana', 'visto: Luis', 'visto: Marta']);
    expect(trace.result).toEqual(['Luis', 'Marta']);
  });

  it('groupingBy agrupa y counting cuenta (en el orden del HashMap)', () => {
    expect(collected('collect-grouping')).toBe('{2=[Mo], 3=[Ana, Bea], 4=[Luis, Iker], 5=[Marta]}');
    expect(collected('collect-grouping-counting')).toBe('{2=1, 3=2, 4=2, 5=1}');
  });

  it('partitioningBy muestra siempre las dos claves, aunque una quede vacía', () => {
    expect(collected('collect-partitioning')).toBe('{false=[3, 1, 2], true=[5, 8, 9]}');
    expect(collected('collect-partitioning-empty')).toBe('{false=[5, 3, 8], true=[]}');
  });

  it('joining pone el delimitador entre elementos y el prefijo/sufijo al final', () => {
    expect(collected('collect-joining')).toBe('Ana, Luis, Marta');
    expect(collected('collect-joining-prefix')).toBe('[Luis, Marta]');
  });

  it('toMap sin merge lanza IllegalStateException con la clave repetida y deja de leer', () => {
    const trace = examples['collect-tomap-duplicate'].run();
    expect(trace.exception).toBe(
      'java.lang.IllegalStateException: Duplicate key 3 (attempted merging values Ana and Bea)',
    );
    expect(pulls('collect-tomap-duplicate')).toBe(3); // Marta nunca se lee
    expect(collected('collect-tomap-merge')).toBe('{3=Ana-Bea, 4=Luis, 5=Marta}');
  });

  it('las tres variantes de reduce dan 10, Optional[10] y Optional.empty', () => {
    expect(examples['reduce-identity'].run().reduction).toEqual({ kind: 'value', value: 10 });
    expect(examples['reduce-optional'].run().reduction).toEqual({ kind: 'optional', value: 10 });
    expect(examples['reduce-empty'].run().reduction).toEqual({ kind: 'optional', value: null });
  });
});
