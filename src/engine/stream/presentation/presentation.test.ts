import { describe, expect, it } from 'vitest';
import { SimStream } from '@/engine/stream/simulation/stream';
import { snapshotAt } from './snapshot';
import { toJavaLines, stageOfEvent } from './javaCode';
import { collectorFormula, describeEvent } from './describe';
import { Collectors } from '@/engine/stream/collectors/collectors';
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

describe('collect en la presentación', () => {
  const length = (v: Value) => String(v).length;
  const grouping = () => SimStream.of('Ana', 'Luis', 'Bea').collect(Collectors.groupingBy('String::length', length));

  it('declara el tipo del Map o del String según el Collector', () => {
    expect(toJavaLines(grouping())[0]!.text).toBe('Map<Integer, List<String>> result = Stream.of("Ana", "Luis", "Bea")');
    expect(toJavaLines(grouping()).at(-1)!.text).toBe('        .collect(Collectors.groupingBy(String::length));');
    const counting = SimStream.of('Ana').collect(Collectors.groupingBy('String::length', length, 'counting'));
    expect(toJavaLines(counting)[0]!.text).toMatch(/^Map<Integer, Long> result = /);
    const parts = SimStream.of(1).collect(Collectors.partitioningBy('n -> n > 4', (n) => (n as number) > 4));
    expect(toJavaLines(parts)[0]!.text).toMatch(/^Map<Boolean, List<Integer>> result = /);
    expect(toJavaLines(SimStream.of('a').collect(Collectors.joining()))[0]!.text).toMatch(/^String result = /);
    const toMap = SimStream.of('Ana').collect(Collectors.toMap('s -> s', (s) => s, 'String::length', length));
    expect(toJavaLines(toMap)[0]!.text).toMatch(/^Map<String, Integer> result = /);
  });

  it('un resultType conocido manda sobre lo deducido de la traza', () => {
    const empty = SimStream.empty('String').collect(Collectors.toMap('s -> s', (s) => s, 'String::length', length));
    expect(toJavaLines(empty, 'String', 'Map<String, Integer>')[0]!.text).toBe(
      'Map<String, Integer> result = Stream.<String>empty()',
    );
  });

  it('el snapshot sigue el contenedor paso a paso', () => {
    const t = grouping();
    expect(snapshotAt(t, 1).collector).toBeNull(); // begin: aún no existe
    expect(snapshotAt(t, 2).collector).toEqual({ kind: 'map', entries: [] }); // supplier
    expect(snapshotAt(t, 4).collector).toEqual({ kind: 'map', entries: [{ key: 3, value: ['Ana'] }] });
    expect(snapshotAt(t, 4).token).toMatchObject({ status: 'collected', item: { value: 'Ana' } });
    expect(snapshotAt(t, t.events.length).collector).toEqual({
      kind: 'map',
      entries: [
        { key: 3, value: ['Ana', 'Bea'] },
        { key: 4, value: ['Luis'] },
      ],
    });
  });

  it('narra el accumulator, la fórmula y el resultado como lo imprime Java', () => {
    const t = grouping();
    const texts = t.events.map((e) => describeEvent(e, t.definition));
    expect(texts[1]).toMatch(/supplier.*HashMap vacío/);
    expect(texts[3]).toBe(
      'El clasificador String::length da 3 para "Ana". Ese grupo no existía: se crea con una lista nueva y "Ana" entra en ella.',
    );
    expect(texts.at(-1)).toBe('Fin. collect devuelve {3=[Ana, Bea], 4=[Luis]}.');
    const collector = t.definition.terminal.kind === 'collect' ? t.definition.terminal.collector : null;
    expect(collectorFormula(t.events[3]!, collector!)).toBe('String::length → 3 (grupo nuevo)');
    expect(collectorFormula(t.events[7]!, collector!)).toBe('String::length → 3');
  });

  it('una excepción termina la traza: el snapshot la muestra y la fuente queda sin leer', () => {
    const t = SimStream.of('Ana', 'Bea', 'Luis').collect(Collectors.toMap('String::length', length, 's -> s', (s) => s));
    const last = snapshotAt(t, t.events.length);
    expect(last.finished).toBe(true);
    expect(last.exception).toMatch(/^java\.lang\.IllegalStateException: Duplicate key 3/);
    expect(last.token).toMatchObject({ status: 'thrown', item: { value: 'Bea' } });
    expect(last.pending.map((i) => i.value)).toEqual(['Luis']);
    expect(describeEvent(t.events.at(-1)!, t.definition)).toMatch(/toMap no tiene función de merge.*IllegalStateException/);
  });

  it('joining narra el finisher con prefijo y sufijo', () => {
    const t = SimStream.of('Ana').collect(Collectors.joining(', ', '[', ']'));
    const finish = t.events.find((e) => e.type === 'collector-finish')!;
    expect(describeEvent(finish, t.definition)).toMatch(/prefijo y el sufijo: "\[Ana\]"/);
    expect(describeEvent(t.events.at(-1)!, t.definition)).toBe('Fin. collect devuelve "[Ana]".');
  });
});
