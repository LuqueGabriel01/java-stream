import { describe, expect, it } from 'vitest';
import { SimStream } from '@/engine/stream/simulation/stream';
import { snapshotAt } from './snapshot';
import { toJavaLines, stageOfEvent } from './javaCode';
import { describeEvent } from './describe';
import type { Value } from '@/engine/stream/simulation/types';

const trace = SimStream.of(1, 2, 3, 4)
  .filter('n -> n % 2 == 0', (v: Value) => (v as number) % 2 === 0)
  .map('n -> n * 10', (v: Value) => (v as number) * 10)
  .toList();

describe('snapshotAt', () => {
  it('en el paso 0 no ha empezado y toda la fuente está pendiente', () => {
    const s = snapshotAt(trace, 0);
    expect(s.started).toBe(false);
    expect(s.current).toBeNull();
    expect(s.pending.map((i) => i.value)).toEqual([1, 2, 3, 4]);
    expect(s.collected).toEqual([]);
  });

  it('refleja la ficha descartada por filter', () => {
    const s = snapshotAt(trace, 3); // begin, pull 1, filter 1 x
    expect(s.token).toMatchObject({ stage: 0, status: 'dropped', item: { value: 1 } });
    expect(s.pending.map((i) => i.value)).toEqual([2, 3, 4]);
  });

  it('refleja la transformación de map con el valor previo', () => {
    const s = snapshotAt(trace, 6); // ... pull 2, filter 2 ok, map 2->20
    expect(s.token).toMatchObject({ stage: 1, status: 'transformed', item: { value: 20 }, previous: { value: 2 } });
  });

  it('al final está terminado y con el resultado recogido', () => {
    const s = snapshotAt(trace, trace.events.length);
    expect(s.finished).toBe(true);
    expect(s.collected.map((i) => i.value)).toEqual([20, 40]);
  });

  it('acota pasos fuera de rango', () => {
    expect(snapshotAt(trace, -5).step).toBe(0);
    expect(snapshotAt(trace, 999).step).toBe(trace.events.length);
  });

  it('marca el cortocircuito y deja los elementos no leídos como pendientes', () => {
    const t = SimStream.of(1, 2, 3, 4).limit(1).toList();
    const s = snapshotAt(t, t.events.length);
    expect(s.cancelled).toBe(true);
    expect(s.pending.map((i) => i.value)).toEqual([2, 3, 4]);
  });

  it('acumula la salida de consola de peek y forEach hasta el paso actual', () => {
    const t = SimStream.of('a', 'b')
      .peek('s -> System.out.println("peek " + s)', (v) => `peek ${v}`)
      .forEach('System.out::println', (v) => String(v));
    const firstConsume = t.events.findIndex((e) => e.type === 'consume') + 1;
    expect(snapshotAt(t, firstConsume).printed).toEqual(['peek a', 'a']);
    expect(snapshotAt(t, firstConsume).token).toMatchObject({ status: 'consumed', item: { value: 'a' } });
    expect(snapshotAt(t, t.events.length).printed).toEqual(['peek a', 'a', 'peek b', 'b']);
  });

  it('sigue el valor del acumulador de reduce paso a paso', () => {
    const sum = (a: Value, b: Value) => (a as number) + (b as number);
    const t = SimStream.of(1, 2, 3).reduce(10, 'Integer::sum', sum);
    expect(snapshotAt(t, 1).accumulator).toBeNull(); // solo begin
    expect(snapshotAt(t, 2).accumulator).toBe(10); // reduce-init
    expect(snapshotAt(t, 4).accumulator).toBe(11); // op(10, 1)
    expect(snapshotAt(t, 4).token).toMatchObject({ status: 'accumulated', item: { value: 1 } });
    expect(snapshotAt(t, t.events.length).accumulator).toBe(16);
  });

  it('sin identidad el acumulador está vacío hasta el primer elemento', () => {
    const sum = (a: Value, b: Value) => (a as number) + (b as number);
    const t = SimStream.of(5, 6).reduceOptional('Integer::sum', sum);
    expect(snapshotAt(t, 2).accumulator).toBeNull(); // begin, pull 5
    expect(snapshotAt(t, 3).accumulator).toBe(5); // reduce-first
  });

  it('el buffer de sorted se llena y se vacía al emitir', () => {
    const t = SimStream.of(3, 1, 2).sorted().toList();
    const sortStep = t.events.findIndex((e) => e.type === 'sort') + 1;
    expect(snapshotAt(t, sortStep).buffers.get(0)?.map((i) => i.value)).toEqual([1, 2, 3]);
    expect(snapshotAt(t, sortStep + 1).buffers.get(0)?.map((i) => i.value)).toEqual([2, 3]);
    expect(snapshotAt(t, t.events.length).buffers.get(0)).toEqual([]);
  });
});

describe('código Java', () => {
  it('genera una línea por etapa con el tipo del resultado', () => {
    expect(toJavaLines(trace)).toEqual([
      { stage: -1, text: 'List<Integer> result = Stream.of(1, 2, 3, 4)' },
      { stage: 0, text: '        .filter(n -> n % 2 == 0)' },
      { stage: 1, text: '        .map(n -> n * 10)' },
      { stage: 2, text: '        .toList();' },
    ]);
  });

  it('con forEach no declara variable de resultado (es void)', () => {
    const t = SimStream.of(1, 2).peek('n -> {}', () => '').forEach('System.out::println', (v) => String(v));
    expect(toJavaLines(t)).toEqual([
      { stage: -1, text: 'Stream.of(1, 2)' },
      { stage: 0, text: '        .peek(n -> {})' },
      { stage: 1, text: '        .forEach(System.out::println);' },
    ]);
  });

  it('reduce declara el tipo del elemento u Optional según la variante', () => {
    const sum = (a: Value, b: Value) => (a as number) + (b as number);
    expect(toJavaLines(SimStream.of(1, 2).reduce(0, 'Integer::sum', sum))[0]!.text).toBe(
      'Integer result = Stream.of(1, 2)',
    );
    expect(toJavaLines(SimStream.empty().reduceOptional('Integer::sum', sum))).toEqual([
      { stage: -1, text: 'Optional<Integer> result = Stream.<Integer>empty()' },
      { stage: 0, text: '        .reduce(Integer::sum);' },
    ]);
  });

  it('begin y end resaltan la operación terminal', () => {
    expect(stageOfEvent({ type: 'begin' }, 2)).toBe(2);
    expect(stageOfEvent(trace.events[1]!, 2)).toBe(-1);
  });
});

describe('describeEvent', () => {
  it('narra cada evento en español', () => {
    const texts = trace.events.map((e) => describeEvent(e, trace.definition));
    expect(texts[0]).toMatch(/perezoso/);
    expect(texts[2]).toBe('1 no cumple el predicado de filter(n -> n % 2 == 0): se descarta.');
    expect(texts.at(-1)).toBe('Fin. Resultado: [20, 40].');
  });
});

describe('describeEvent con reduce', () => {
  const sum = (a: Value, b: Value) => (a as number) + (b as number);

  it('narra la llamada al BinaryOperator y el resultado Optional', () => {
    const t = SimStream.of(1, 2).reduceOptional('Integer::sum', sum);
    const texts = t.events.map((e) => describeEvent(e, t.definition));
    expect(texts).toContain('Se llama al BinaryOperator con (1, 2) y devuelve 3: es el nuevo acumulador.');
    expect(texts.at(-1)).toBe('Fin. reduce(Integer::sum) devuelve Optional[3].');
  });

  it('stream vacío sin identidad termina en Optional.empty', () => {
    const t = SimStream.empty().reduceOptional('Integer::sum', sum);
    expect(describeEvent(t.events.at(-1)!, t.definition)).toBe('Fin. reduce(Integer::sum) devuelve Optional.empty.');
  });
});
