/**
 * Catálogo de piezas del playground "Construye tu stream".
 *
 * Cada pieza es una operación con su lambda ya escrita (en texto Java para mostrarla y en
 * TS para simularla) y con los tipos que acepta y produce, igual que comprobaría el
 * compilador de Java. Las combinaciones se validan contra la JVM real en `jvm.test.ts`.
 * TS puro: sin React ni DOM.
 */
import { SimStream } from '@/engine/stream/simulation/stream';
import { Collectors } from '@/engine/stream/collectors/collectors';
import { integerCompare, javaStringCompare } from '@/engine/functional/comparator/comparator';
import type { Trace, Value } from '@/engine/stream/simulation/types';

/** Tipo de los elementos del stream en cada punto del pipeline. */
export type ElementType = 'Integer' | 'String';

export interface Source {
  readonly id: string;
  readonly label: string;
  readonly type: ElementType;
  readonly values: readonly Value[];
}

interface BlockBase {
  readonly id: string;
  /** Texto Java de la operación, tal como aparece en el pipeline. */
  readonly code: string;
  /** Explicación corta de lo que hace. */
  readonly hint: string;
  /** Tipo de elemento que necesita; 'any' = cualquiera. */
  readonly accepts: ElementType | 'any';
}

export interface IntermediateBlock extends BlockBase {
  readonly kind: 'intermediate';
  /** Tipo de elemento que sale; 'same' = el mismo que entra. */
  readonly produces: ElementType | 'same';
  apply(stream: SimStream): SimStream;
}

export interface TerminalBlock extends BlockBase {
  readonly kind: 'terminal';
  /** Tipo Java del resultado, en función del tipo de elemento (p. ej. List<Integer>). */
  resultType(element: ElementType): string | null;
  run(stream: SimStream): Trace;
}

export type Block = IntermediateBlock | TerminalBlock;

const num = (v: Value) => v as number;
const str = (v: Value) => String(v);

export const sources: readonly Source[] = [
  { id: 'numbers', label: 'Números', type: 'Integer', values: [5, 3, 8, 1, 9, 2] },
  { id: 'names', label: 'Nombres', type: 'String', values: ['Ana', 'Luis', 'Marta', 'Mo', 'Bea'] },
];

export const intermediateBlocks: readonly IntermediateBlock[] = [
  {
    kind: 'intermediate',
    id: 'filter-even',
    code: 'filter(n -> n % 2 == 0)',
    hint: 'Se queda con los pares.',
    accepts: 'Integer',
    produces: 'same',
    apply: (s) => s.filter('n -> n % 2 == 0', (n) => num(n) % 2 === 0),
  },
  {
    kind: 'intermediate',
    id: 'filter-gt4',
    code: 'filter(n -> n > 4)',
    hint: 'Se queda con los mayores que 4.',
    accepts: 'Integer',
    produces: 'same',
    apply: (s) => s.filter('n -> n > 4', (n) => num(n) > 4),
  },
  {
    kind: 'intermediate',
    id: 'map-times10',
    code: 'map(n -> n * 10)',
    hint: 'Multiplica cada número por 10.',
    accepts: 'Integer',
    produces: 'same',
    apply: (s) => s.map('n -> n * 10', (n) => num(n) * 10),
  },
  {
    kind: 'intermediate',
    id: 'map-square',
    code: 'map(n -> n * n)',
    hint: 'Eleva cada número al cuadrado.',
    accepts: 'Integer',
    produces: 'same',
    apply: (s) => s.map('n -> n * n', (n) => num(n) * num(n)),
  },
  {
    kind: 'intermediate',
    id: 'filter-long',
    code: 'filter(s -> s.length() > 3)',
    hint: 'Se queda con los nombres de más de 3 letras.',
    accepts: 'String',
    produces: 'same',
    apply: (s) => s.filter('s -> s.length() > 3', (v) => str(v).length > 3),
  },
  {
    kind: 'intermediate',
    id: 'filter-starts-m',
    code: 'filter(s -> s.startsWith("M"))',
    hint: 'Se queda con los que empiezan por M.',
    accepts: 'String',
    produces: 'same',
    apply: (s) => s.filter('s -> s.startsWith("M")', (v) => str(v).startsWith('M')),
  },
  {
    kind: 'intermediate',
    id: 'map-upper',
    code: 'map(String::toUpperCase)',
    hint: 'Pasa cada nombre a mayúsculas.',
    accepts: 'String',
    produces: 'same',
    apply: (s) => s.map('String::toUpperCase', (v) => str(v).toUpperCase()),
  },
  {
    kind: 'intermediate',
    id: 'map-length',
    code: 'map(String::length)',
    hint: 'Convierte cada nombre en su longitud: el stream pasa a ser de Integer.',
    accepts: 'String',
    produces: 'Integer',
    apply: (s) => s.map('String::length', (v) => str(v).length),
  },
  {
    kind: 'intermediate',
    id: 'flatmap-dup',
    code: 'flatMap(n -> Stream.of(n, n * 10))',
    hint: 'Cada número se convierte en dos: él mismo y su ×10.',
    accepts: 'Integer',
    produces: 'same',
    apply: (s) => s.flatMap('n -> Stream.of(n, n * 10)', (n) => [n, num(n) * 10]),
  },
  {
    kind: 'intermediate',
    id: 'flatmap-letters',
    code: 'flatMap(s -> Arrays.stream(s.split("")))',
    hint: 'Cada nombre se convierte en sus letras: un stream de letras.',
    accepts: 'String',
    produces: 'same',
    apply: (s) => s.flatMap('s -> Arrays.stream(s.split(""))', (v) => str(v).split('')),
  },
  {
    kind: 'intermediate',
    id: 'sorted',
    code: 'sorted()',
    hint: 'Ordena (orden natural). Tiene que ver todos los elementos antes de emitir.',
    accepts: 'any',
    produces: 'same',
    apply: (s) => s.sorted(),
  },
  {
    kind: 'intermediate',
    id: 'sorted-reverse',
    code: 'sorted(Comparator.reverseOrder())',
    hint: 'Ordena al revés (de mayor a menor, o de la Z a la A).',
    accepts: 'any',
    produces: 'same',
    // Integer.compare o String.compareTo con los operandos intercambiados, como Java.
    apply: (s) =>
      s.sorted('Comparator.reverseOrder()', (a, b) =>
        typeof a === 'number' ? integerCompare(num(b), num(a)) : javaStringCompare(str(b), str(a)),
      ),
  },
  {
    kind: 'intermediate',
    id: 'sorted-by-length',
    code: 'sorted(Comparator.comparing(String::length))',
    hint: 'Ordena por longitud; los empates conservan su orden.',
    accepts: 'String',
    produces: 'same',
    apply: (s) =>
      s.sorted('Comparator.comparing(String::length)', (a, b) => integerCompare(str(a).length, str(b).length)),
  },
  {
    kind: 'intermediate',
    id: 'limit-3',
    code: 'limit(3)',
    hint: 'Deja pasar como mucho 3 y corta la fuente.',
    accepts: 'any',
    produces: 'same',
    apply: (s) => s.limit(3),
  },
  {
    kind: 'intermediate',
    id: 'peek',
    code: 'peek(x -> System.out.println("visto: " + x))',
    hint: 'Imprime cada elemento que pasa por aquí, sin cambiarlo.',
    accepts: 'any',
    produces: 'same',
    apply: (s) => s.peek('x -> System.out.println("visto: " + x)', (v) => `visto: ${v}`),
  },
];

export const terminalBlocks: readonly TerminalBlock[] = [
  {
    kind: 'terminal',
    id: 'to-list',
    code: 'toList()',
    hint: 'Recoge el resultado en una lista.',
    accepts: 'any',
    resultType: (t) => `List<${t}>`,
    run: (s) => s.toList(),
  },
  {
    kind: 'terminal',
    id: 'for-each',
    code: 'forEach(System.out::println)',
    hint: 'Imprime cada elemento. No devuelve nada (void).',
    accepts: 'any',
    resultType: () => null,
    run: (s) => s.forEach('System.out::println', (v) => String(v)),
  },
  {
    kind: 'terminal',
    id: 'reduce-sum',
    code: 'reduce(0, Integer::sum)',
    hint: 'Suma todos los números (empieza en 0).',
    accepts: 'Integer',
    resultType: () => 'Integer',
    run: (s) => s.reduce(0, 'Integer::sum', (a, b) => num(a) + num(b)),
  },
  {
    kind: 'terminal',
    id: 'reduce-max',
    code: 'reduce(Integer::max)',
    hint: 'El mayor de todos. Devuelve Optional (vacío si no hay elementos).',
    accepts: 'Integer',
    resultType: () => 'Optional<Integer>',
    run: (s) => s.reduceOptional('Integer::max', (a, b) => Math.max(num(a), num(b))),
  },
  {
    kind: 'terminal',
    id: 'collect-joining',
    code: 'collect(Collectors.joining(", "))',
    hint: 'Une los textos en un solo String, separados por comas.',
    accepts: 'String',
    resultType: () => 'String',
    run: (s) => s.collect(Collectors.joining(', ')),
  },
  {
    kind: 'terminal',
    id: 'collect-grouping-length',
    code: 'collect(Collectors.groupingBy(String::length))',
    hint: 'Agrupa los textos por longitud en un Map.',
    accepts: 'String',
    resultType: () => 'Map<Integer, List<String>>',
    run: (s) => s.collect(Collectors.groupingBy('String::length', (v) => str(v).length)),
  },
  {
    kind: 'terminal',
    id: 'collect-grouping-mod3',
    code: 'collect(Collectors.groupingBy(n -> n % 3))',
    hint: 'Agrupa los números por su resto al dividir entre 3.',
    accepts: 'Integer',
    resultType: () => 'Map<Integer, List<Integer>>',
    run: (s) => s.collect(Collectors.groupingBy('n -> n % 3', (n) => num(n) % 3)),
  },
  {
    kind: 'terminal',
    id: 'collect-partitioning',
    code: 'collect(Collectors.partitioningBy(n -> n > 4))',
    hint: 'Separa los números en dos listas: mayores que 4 (true) y el resto (false).',
    accepts: 'Integer',
    resultType: () => 'Map<Boolean, List<Integer>>',
    run: (s) => s.collect(Collectors.partitioningBy('n -> n > 4', (n) => num(n) > 4)),
  },
  {
    kind: 'terminal',
    id: 'collect-tomap',
    code: 'collect(Collectors.toMap(s -> s, String::length))',
    hint: 'Map de cada texto a su longitud. ¡Una clave repetida lanza una excepción!',
    accepts: 'String',
    resultType: () => 'Map<String, Integer>',
    run: (s) => s.collect(Collectors.toMap('s -> s', (v) => v, 'String::length', (v) => str(v).length)),
  },
  {
    kind: 'terminal',
    id: 'collect-tomap-merge',
    code: 'collect(Collectors.toMap(n -> n % 3, n -> n, Integer::sum))',
    hint: 'Map del resto entre 3 a la suma de los números con ese resto (merge con Integer::sum).',
    accepts: 'Integer',
    resultType: () => 'Map<Integer, Integer>',
    run: (s) =>
      s.collect(
        Collectors.toMap('n -> n % 3', (n) => num(n) % 3, 'n -> n', (n) => n, {
          code: 'Integer::sum',
          fn: (a, b) => num(a) + num(b),
        }),
      ),
  },
];

export const allBlocks: readonly Block[] = [...intermediateBlocks, ...terminalBlocks];

export function findBlock(id: string): Block | undefined {
  return allBlocks.find((b) => b.id === id);
}

export function findSource(id: string): Source | undefined {
  return sources.find((s) => s.id === id);
}
