import { describe, expect, it, vi } from 'vitest';
import { SimStream } from './stream';
import { printedLines, simulate } from './simulate';
import type { TraceEvent, Value } from './types';

/** Representación compacta de la traza para comparar órdenes de ejecución. */
function compact(events: readonly TraceEvent[]): string[] {
  return events.map((e) => {
    switch (e.type) {
      case 'begin':
        return 'begin';
      case 'pull':
        return `pull ${e.item.value}`;
      case 'filter':
        return `filter ${e.item.value} ${e.passed ? 'ok' : 'x'}`;
      case 'map':
        return `map ${e.input.value}->${e.output.value}`;
      case 'peek':
        return `peek ${e.item.value}: ${e.printed}`;
      case 'consume':
        return `forEach ${e.item.value}: ${e.printed}`;
      case 'reduce-init':
        return `init ${e.value}`;
      case 'reduce-first':
        return `first ${e.item.value}`;
      case 'accumulate':
        return `op(${e.before},${e.item.value})=${e.after}`;
      case 'buffer':
        return `buffer ${e.item.value}`;
      case 'sort':
        return `sort [${e.items.map((i) => i.value).join(',')}]`;
      case 'limit':
        return `limit ${e.item.value} ${e.passed ? 'ok' : 'x'}`;
      case 'cancel':
        return `cancel@${e.stage}`;
      case 'collect':
        return `collect ${e.item.value}`;
      case 'end':
        return `end [${e.result.join(',')}]`;
    }
  });
}

const isEven = (v: Value) => (v as number) % 2 === 0;
const times10 = (v: Value) => (v as number) * 10;

describe('evaluación perezosa', () => {
  it('no ejecuta ninguna lambda hasta la operación terminal', () => {
    const predicate = vi.fn(isEven);
    const mapper = vi.fn(times10);

    const pipeline = SimStream.of(1, 2, 3).filter('n -> n % 2 == 0', predicate).map('n -> n * 10', mapper);

    expect(predicate).not.toHaveBeenCalled();
    expect(mapper).not.toHaveBeenCalled();

    pipeline.toList();

    expect(predicate).toHaveBeenCalledTimes(3);
    expect(mapper).toHaveBeenCalledTimes(1);
  });

  it('las operaciones intermedias devuelven pipelines nuevos e inmutables', () => {
    const base = SimStream.of(1, 2, 3);
    const filtered = base.filter('n -> n > 1', (v) => (v as number) > 1);

    expect(base.toList().result).toEqual([1, 2, 3]);
    expect(filtered.toList().result).toEqual([2, 3]);
  });

  it('el primer evento es begin, y no hay eventos anteriores a la terminal', () => {
    const { events } = SimStream.of(1).toList();
    expect(events[0]).toEqual({ type: 'begin' });
  });
});

describe('filter → map → toList', () => {
  const trace = SimStream.of(1, 2, 3, 4)
    .filter('n -> n % 2 == 0', isEven)
    .map('n -> n * 10', times10)
    .toList();

  it('produce el resultado correcto', () => {
    expect(trace.result).toEqual([20, 40]);
  });

  it('procesa elemento a elemento, no etapa a etapa', () => {
    expect(compact(trace.events)).toEqual([
      'begin',
      'pull 1',
      'filter 1 x',
      'pull 2',
      'filter 2 ok',
      'map 2->20',
      'collect 20',
      'pull 3',
      'filter 3 x',
      'pull 4',
      'filter 4 ok',
      'map 4->40',
      'collect 40',
      'end [20,40]',
    ]);
  });

  it('map conserva la identidad del elemento original', () => {
    const map = trace.events.find((e) => e.type === 'map');
    expect(map?.type === 'map' && map.input.id === map.output.id).toBe(true);
  });

  it('sin elementos solo hay begin y end', () => {
    const empty = SimStream.of().filter('n -> true', () => true).toList();
    expect(compact(empty.events)).toEqual(['begin', 'end []']);
  });
});

describe('sorted (operación con estado)', () => {
  it('acumula todos los elementos y solo emite al terminar la fuente', () => {
    const trace = SimStream.of(3, 1, 2).sorted().map('n -> n * 10', times10).toList();

    expect(compact(trace.events)).toEqual([
      'begin',
      'pull 3',
      'buffer 3',
      'pull 1',
      'buffer 1',
      'pull 2',
      'buffer 2',
      'sort [1,2,3]',
      'map 1->10',
      'collect 10',
      'map 2->20',
      'collect 20',
      'map 3->30',
      'collect 30',
      'end [10,20,30]',
    ]);
  });

  it('es estable con un comparador que empata', () => {
    const byLength = (a: Value, b: Value) => String(a).length - String(b).length;
    const trace = SimStream.of('ccc', 'b', 'a', 'dd').sorted('Comparator.comparing(String::length)', byLength).toList();
    expect(trace.result).toEqual(['b', 'a', 'dd', 'ccc']);
  });

  it('ordena cadenas por orden natural', () => {
    expect(SimStream.of('pera', 'Banana', 'manzana').sorted().toList().result).toEqual(['Banana', 'manzana', 'pera']);
  });

  it('lanza ClassCastException si los tipos no son comparables', () => {
    expect(() => SimStream.of(1, 'a').sorted().toList()).toThrow(/ClassCastException/);
  });
});

describe('limit (cortocircuito)', () => {
  it('deja de leer la fuente en cuanto tiene suficientes elementos', () => {
    const trace = SimStream.of(1, 2, 3, 4, 5, 6).limit(2).toList();

    expect(trace.result).toEqual([1, 2]);
    expect(compact(trace.events)).toEqual([
      'begin',
      'pull 1',
      'limit 1 ok',
      'collect 1',
      'pull 2',
      'limit 2 ok',
      'collect 2',
      'cancel@-1',
      'end [1,2]',
    ]);
  });

  it('filter + limit: solo se evalúa el predicado hasta encontrar los necesarios', () => {
    const predicate = vi.fn(isEven);
    const trace = SimStream.of(1, 2, 3, 4, 5, 6, 7, 8).filter('n -> n % 2 == 0', predicate).limit(2).toList();

    expect(trace.result).toEqual([2, 4]);
    expect(predicate).toHaveBeenCalledTimes(4);
    expect(trace.events.filter((e) => e.type === 'pull')).toHaveLength(4);
  });

  it('limit(0) no lee ningún elemento', () => {
    const trace = SimStream.of(1, 2, 3).limit(0).toList();
    expect(compact(trace.events)).toEqual(['begin', 'cancel@-1', 'end []']);
  });

  it('un limit mayor que la fuente lee todo sin cortocircuito', () => {
    const trace = SimStream.of(1, 2).limit(5).toList();
    expect(trace.result).toEqual([1, 2]);
    expect(trace.events.some((e) => e.type === 'cancel')).toBe(false);
  });

  it('rechaza tamaños negativos como IllegalArgumentException', () => {
    expect(() => SimStream.of(1).limit(-1).toList()).toThrow(/IllegalArgumentException/);
  });
});

describe('sorted + limit', () => {
  it('sorted().limit(n) tiene que leer TODA la fuente (sorted no propaga la cancelación)', () => {
    const trace = SimStream.of(5, 3, 1, 4, 2).sorted().limit(2).toList();

    expect(trace.result).toEqual([1, 2]);
    expect(trace.events.filter((e) => e.type === 'pull')).toHaveLength(5);
    expect(compact(trace.events).slice(-7)).toEqual([
      'sort [1,2,3,4,5]',
      'limit 1 ok',
      'collect 1',
      'limit 2 ok',
      'collect 2',
      `cancel@0`,
      'end [1,2]',
    ]);
  });

  it('limit(n).sorted() corta la fuente antes de ordenar', () => {
    const trace = SimStream.of(5, 3, 1, 4, 2).limit(3).sorted().toList();

    expect(trace.result).toEqual([1, 3, 5]);
    expect(trace.events.filter((e) => e.type === 'pull')).toHaveLength(3);
    expect(compact(trace.events)).toContain('cancel@-1');
  });
});

describe('peek y forEach (Consumer)', () => {
  const names = () => SimStream.of('Ana', 'Luis', 'Marta');
  const longName = (v: Value) => String(v).length > 3;

  it('peek no ejecuta su Consumer sin operación terminal', () => {
    const action = vi.fn((v: Value) => `peek: ${v}`);
    const pipeline = names().peek('s -> System.out.println("peek: " + s)', action).filter('s -> s.length() > 3', longName);

    expect(action).not.toHaveBeenCalled();
    pipeline.toList();
    expect(action).toHaveBeenCalledTimes(3);
  });

  it('peek y forEach se intercalan elemento a elemento', () => {
    const trace = names()
      .peek('s -> System.out.println("peek: " + s)', (v) => `peek: ${v}`)
      .filter('s -> s.length() > 3', longName)
      .forEach('s -> System.out.println("forEach: " + s)', (v) => `forEach: ${v}`);

    expect(printedLines(trace.events)).toEqual([
      'peek: Ana',
      'peek: Luis',
      'forEach: Luis',
      'peek: Marta',
      'forEach: Marta',
    ]);
  });

  it('peek deja pasar el mismo elemento sin modificarlo', () => {
    const trace = names().peek('s -> {}', () => '').toList();
    expect(trace.result).toEqual(['Ana', 'Luis', 'Marta']);
  });

  it('forEach es void: la traza no tiene resultado', () => {
    const trace = names().forEach('System.out::println', (v) => String(v));
    expect(trace.result).toEqual([]);
    expect(compact(trace.events).at(-1)).toBe('end []');
    expect(trace.events.filter((e) => e.type === 'consume')).toHaveLength(3);
  });

  it('con limit, peek solo ve los elementos que llegan a leerse', () => {
    const trace = names()
      .peek('s -> System.out.println(s)', (v) => String(v))
      .limit(1)
      .forEach('System.out::println', (v) => `>> ${v}`);
    expect(printedLines(trace.events)).toEqual(['Ana', '>> Ana']);
  });

  it('peek antes de sorted ve todos los elementos antes de que forEach reciba ninguno', () => {
    const trace = SimStream.of(3, 1, 2)
      .peek('n -> System.out.println("visto " + n)', (v) => `visto ${v}`)
      .sorted()
      .forEach('System.out::println', (v) => String(v));
    expect(printedLines(trace.events)).toEqual(['visto 3', 'visto 1', 'visto 2', '1', '2', '3']);
  });
});

describe('reduce (BinaryOperator)', () => {
  const sum = (a: Value, b: Value) => (a as number) + (b as number);

  it('con identidad: el acumulador empieza en la identidad y op se aplica a cada elemento', () => {
    const trace = SimStream.of(1, 2, 3).reduce(0, 'Integer::sum', sum);
    expect(trace.reduction).toEqual({ kind: 'value', value: 6 });
    expect(compact(trace.events)).toEqual([
      'begin',
      'init 0',
      'pull 1',
      'op(0,1)=1',
      'pull 2',
      'op(1,2)=3',
      'pull 3',
      'op(3,3)=6',
      'end []',
    ]);
  });

  it('sin identidad: el primer elemento pasa a ser el acumulador sin llamar a op', () => {
    const op = vi.fn(sum);
    const trace = SimStream.of(1, 2, 3).reduceOptional('Integer::sum', op);
    expect(trace.reduction).toEqual({ kind: 'optional', value: 6 });
    expect(compact(trace.events)).toEqual([
      'begin',
      'pull 1',
      'first 1',
      'pull 2',
      'op(1,2)=3',
      'pull 3',
      'op(3,3)=6',
      'end []',
    ]);
    expect(op).toHaveBeenCalledTimes(2); // n - 1
  });

  it('con identidad se llama a op n veces; sin identidad, n - 1', () => {
    const withIdentity = vi.fn(sum);
    const without = vi.fn(sum);
    SimStream.of(1, 2, 3, 4).reduce(0, 'Integer::sum', withIdentity);
    SimStream.of(1, 2, 3, 4).reduceOptional('Integer::sum', without);
    expect(withIdentity).toHaveBeenCalledTimes(4);
    expect(without).toHaveBeenCalledTimes(3);
  });

  it('stream vacío con identidad devuelve la identidad', () => {
    const trace = SimStream.empty().reduce(0, 'Integer::sum', sum);
    expect(trace.reduction).toEqual({ kind: 'value', value: 0 });
  });

  it('stream vacío sin identidad devuelve Optional.empty', () => {
    const trace = SimStream.empty().reduceOptional('Integer::sum', sum);
    expect(trace.reduction).toEqual({ kind: 'optional', value: null });
    expect(compact(trace.events)).toEqual(['begin', 'end []']);
  });

  it('un solo elemento sin identidad: Optional con ese elemento y op nunca se llama', () => {
    const op = vi.fn(sum);
    const trace = SimStream.of(7).reduceOptional('Integer::sum', op);
    expect(trace.reduction).toEqual({ kind: 'optional', value: 7 });
    expect(op).not.toHaveBeenCalled();
  });

  it('es secuencial de izquierda a derecha: con una resta se nota el orden', () => {
    const minus = (a: Value, b: Value) => (a as number) - (b as number);
    // ((10 - 3) - 2) = 5
    expect(SimStream.of(10, 3, 2).reduceOptional('(a, b) -> a - b', minus).reduction).toEqual({
      kind: 'optional',
      value: 5,
    });
  });

  it('respeta la pereza y el procesamiento elemento a elemento con filter antes', () => {
    const trace = SimStream.of(1, 2, 3, 4)
      .filter('n -> n % 2 == 0', (v) => (v as number) % 2 === 0)
      .reduce(0, 'Integer::sum', sum);
    expect(compact(trace.events).slice(0, 7)).toEqual([
      'begin',
      'init 0',
      'pull 1',
      'filter 1 x',
      'pull 2',
      'filter 2 ok',
      'op(0,2)=2',
    ]);
    expect(trace.reduction).toEqual({ kind: 'value', value: 6 });
  });

  it('el código Java usa reduce en ambos casos', () => {
    expect(SimStream.of(1).reduceDefinition(0, 'Integer::sum', sum).terminal.code).toBe('reduce(0, Integer::sum)');
    expect(SimStream.of(1).reduceOptionalDefinition('Integer::sum', sum).terminal.code).toBe('reduce(Integer::sum)');
  });

  it('toList y forEach no tienen reducción', () => {
    expect(SimStream.of(1).toList().reduction).toBeNull();
  });
});

describe('simulate con definición directa', () => {
  it('es equivalente al builder', () => {
    const viaBuilder = SimStream.of(1, 2, 3).map('n -> n + 1', (v) => (v as number) + 1);
    const direct = simulate(viaBuilder.toListDefinition());
    expect(direct.result).toEqual([2, 3, 4]);
  });
});
