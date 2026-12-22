import { describe, expect, it } from 'vitest';
import { printedLines } from '@/engine/stream/simulation/simulate';
import { toJavaLines } from '@/engine/stream/presentation/javaCode';
import { intermediateBlocks, sources, terminalBlocks } from './blocks';
import { MAX_INTERMEDIATE, addBlock, analyze, availability, elementTypeAtEnd, removeBlock, run, type Draft } from './compose';

const numbers: Draft = { sourceId: 'numbers', blockIds: [] };
const names: Draft = { sourceId: 'names', blockIds: [] };
const build = (d: Draft, ...ids: string[]) => ids.reduce(addBlock, d);

describe('operación terminal', () => {
  it('sin terminal no se puede ejecutar', () => {
    const d = build(numbers, 'filter-even', 'map-times10');
    expect(analyze(d).canRun).toBe(false);
    expect(() => run(d)).toThrow();
  });

  it('con terminal se ejecuta: filter → map → toList', () => {
    const d = build(numbers, 'filter-even', 'map-times10', 'to-list');
    expect(analyze(d).canRun).toBe(true);
    expect(run(d).result).toEqual([80, 20]); // [5, 3, 8, 1, 9, 2] → pares [8, 2] → ×10
  });

  it('después de la terminal todas las piezas quedan bloqueadas, con explicación', () => {
    const d = build(numbers, 'to-list');
    for (const b of [...intermediateBlocks, ...terminalBlocks]) {
      const av = availability(d, b.id);
      expect(av.ok, b.id).toBe(false);
      if (!av.ok) expect(av.reason).toMatch(/consumido/);
    }
    expect(() => addBlock(d, 'sorted')).toThrow(/consumido/);
  });

  it('quitar la terminal vuelve a permitir añadir piezas', () => {
    const d = removeBlock(build(numbers, 'sorted', 'to-list'), 1);
    expect(availability(d, 'limit-3').ok).toBe(true);
  });
});

describe('tipos como en Java', () => {
  it('las piezas de String no encajan en un Stream<Integer>', () => {
    const av = availability(numbers, 'map-upper');
    expect(av).toEqual({ ok: false, reason: 'Necesita un Stream<String> y ahora tienes un Stream<Integer>.' });
  });

  it('map(String::length) cambia el tipo: después encajan las piezas de Integer', () => {
    const d = build(names, 'map-length');
    expect(analyze(d).types).toEqual(['String', 'Integer']);
    expect(availability(d, 'filter-even').ok).toBe(true);
    expect(availability(d, 'filter-long').ok).toBe(false);
    expect(availability(d, 'reduce-sum').ok).toBe(true);
  });

  it('reduce(0, Integer::sum) solo vale para números', () => {
    expect(availability(names, 'reduce-sum').ok).toBe(false);
    expect(availability(numbers, 'reduce-sum').ok).toBe(true);
  });

  it('las piezas genéricas (sorted, limit, peek, toList, forEach) valen para cualquier tipo', () => {
    for (const id of ['sorted', 'limit-3', 'peek', 'to-list', 'for-each']) {
      expect(availability(numbers, id).ok, id).toBe(true);
      expect(availability(names, id).ok, id).toBe(true);
    }
  });

  it('quitar la pieza que cambiaba el tipo deja marcadas en rojo las que ya no encajan', () => {
    const d = removeBlock(build(names, 'map-length', 'filter-even', 'to-list'), 0);
    const a = analyze(d);
    expect(a.canRun).toBe(false);
    expect(a.issues).toEqual([{ index: 0, message: 'Necesita un Stream<Integer>, pero aquí el stream es Stream<String>.' }]);
    expect(availability(d, 'sorted')).toEqual({ ok: false, reason: expect.stringMatching(/consumido|rojo/) });
  });

  it('el código Java usa el tipo real aunque ningún elemento llegue al final', () => {
    // longitudes [3, 4, 5, 2, 3] → mayores que 4: [5] → pares: [] (no llega nada a toList)
    const d = build(names, 'map-length', 'filter-gt4', 'filter-even', 'to-list');
    const trace = run(d);
    expect(trace.result).toEqual([]);
    expect(toJavaLines(trace, elementTypeAtEnd(d))[0]!.text).toMatch(/^List<Integer> result = /);
  });
});

describe('límites y ejecución', () => {
  it(`como mucho ${MAX_INTERMEDIATE} intermedias`, () => {
    const d = build(numbers, ...Array.from({ length: MAX_INTERMEDIATE }, () => 'sorted'));
    expect(availability(d, 'sorted')).toEqual({ ok: false, reason: expect.stringMatching(/Como mucho/) });
    expect(availability(d, 'to-list').ok).toBe(true);
  });

  it('peek y forEach imprimen en consola en orden elemento a elemento', () => {
    const d = build(names, 'peek', 'filter-starts-m', 'for-each');
    expect(printedLines(run(d).events)).toEqual([
      'visto: Ana',
      'visto: Luis',
      'visto: Marta',
      'Marta',
      'visto: Mo',
      'Mo',
      'visto: Bea',
    ]);
  });

  it('todas las fuentes y piezas del catálogo son válidas y con ids únicos', () => {
    const ids = [...intermediateBlocks, ...terminalBlocks].map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(sources.map((s) => s.type).sort()).toEqual(['Integer', 'String']);
  });
});
