import { describe, expect, it } from 'vitest';
import { examples, type ExampleId } from './streamExamples';
import { operations } from './operations';
import { printedLines } from '@/engine/stream';

const pulls = (id: ExampleId) => examples[id].run().events.filter((e) => e.type === 'pull').length;

describe('registro de ejemplos', () => {
  it('todos los ejemplos se ejecutan y terminan con un evento end', () => {
    for (const [id, example] of Object.entries(examples)) {
      const trace = example.run();
      expect(trace.events.at(-1)?.type, id).toBe('end');
    }
  });

  it('todas las variantes de la sección Operaciones apuntan a ejemplos existentes', () => {
    for (const op of operations) {
      expect(op.variants.length, op.slug).toBeGreaterThan(0);
      for (const v of op.variants) expect(examples[v.id], `${op.slug} → ${v.id}`).toBeDefined();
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

  it('las tres variantes de reduce dan 10, Optional[10] y Optional.empty', () => {
    expect(examples['reduce-identity'].run().reduction).toEqual({ kind: 'value', value: 10 });
    expect(examples['reduce-optional'].run().reduction).toEqual({ kind: 'optional', value: 10 });
    expect(examples['reduce-empty'].run().reduction).toEqual({ kind: 'optional', value: null });
  });
});
