import { Collectors, SimStream, type Trace, type Value } from '@/engine/stream';
import {
  COMPARATOR_LIST,
  comparingInt,
  reverseOrder,
} from '@/engine/functional/comparator/comparator';

/**
 * Ejemplos predefinidos para PipelinePlayer.
 *
 * Viven aquí (y no en las páginas .astro) porque contienen funciones:
 * Astro serializa a JSON las props de las islas React y las lambdas
 * no se pueden serializar. La página solo pasa el `id` del ejemplo.
 *
 * `run` invoca la operación terminal (toList, reduce…) y devuelve la traza.
 * Es una función para que nada se ejecute hasta que el visor lo necesite.
 */
interface Example {
  readonly title: string;
  readonly run: () => Trace;
}

const asNumber = (v: Value) => v as number;
const sum = (a: Value, b: Value) => asNumber(a) + asNumber(b);
const isEven = (n: Value) => asNumber(n) % 2 === 0;
const isLong = (s: Value) => String(s).length > 3;
// Los Comparator del visor salen del mismo motor que la lección (valores exactos de Java).
const byLength = comparingInt('String::length', (s) => s.length);
/** Nombres para groupingBy: hay longitudes repetidas (3 y 4) y una sola (2 y 5). */
const NAMES = ['Ana', 'Luis', 'Bea', 'Marta', 'Mo', 'Iker'] as const;

export const examples = {
  // ---------- Sección Operaciones ----------
  'filter-only': {
    title: 'filter → toList',
    run: () => SimStream.of(1, 2, 3, 4, 5, 6).filter('n -> n % 2 == 0', isEven).toList(),
  },
  'map-only': {
    title: 'map → toList',
    run: () =>
      SimStream.of(1, 2, 3)
        .map('n -> n * n', (n) => asNumber(n) * asNumber(n))
        .toList(),
  },
  'peek-filter-toList': {
    title: 'peek → filter → toList',
    run: () =>
      SimStream.of('Ana', 'Luis', 'Marta')
        .peek('s -> System.out.println("visto: " + s)', (s) => `visto: ${s}`)
        .filter('s -> s.length() > 3', isLong)
        .toList(),
  },
  'sorted-map': {
    title: 'sorted → map → toList',
    run: () =>
      SimStream.of(3, 1, 2)
        .sorted()
        .map('n -> n * 10', (n) => asNumber(n) * 10)
        .toList(),
  },
  'sorted-limit': {
    title: 'sorted → limit → toList',
    run: () => SimStream.of(5, 3, 1, 4, 2).sorted().limit(2).toList(),
  },
  'filter-limit': {
    title: 'filter → limit → toList',
    run: () => SimStream.of(1, 2, 3, 4, 5, 6, 7, 8).filter('n -> n % 2 == 0', isEven).limit(2).toList(),
  },
  'limit-sorted': {
    title: 'limit → sorted → toList',
    run: () => SimStream.of(5, 3, 1, 4, 2).limit(3).sorted().toList(),
  },
  'forEach-print': {
    title: 'forEach',
    run: () => SimStream.of('Ana', 'Luis', 'Marta').forEach('System.out::println', (s) => String(s)),
  },
  'filter-forEach': {
    title: 'filter → forEach',
    run: () =>
      SimStream.of('Ana', 'Luis', 'Marta')
        .filter('s -> s.length() > 3', isLong)
        .forEach('s -> System.out.println("Hola, " + s)', (s) => `Hola, ${s}`),
  },
  'sorted-by-length': {
    title: 'sorted con Comparator → toList',
    run: () =>
      SimStream.of(...COMPARATOR_LIST)
        .sorted('Comparator.comparing(String::length)', (a, b) => byLength.compare(String(a), String(b)).result)
        .toList(),
  },
  'sorted-reverse': {
    title: 'sorted en orden inverso → toList',
    run: () =>
      SimStream.of(...COMPARATOR_LIST)
        .sorted('Comparator.reverseOrder()', (a, b) => reverseOrder.compare(String(a), String(b)).result)
        .toList(),
  },
  'flatmap-split': {
    title: 'flatMap → toList',
    run: () =>
      SimStream.of('Ana,Luis', 'Marta', 'Mo,Bea')
        .flatMap('s -> Arrays.stream(s.split(","))', (s) => String(s).split(','))
        .toList(),
  },
  'flatmap-empty': {
    title: 'flatMap con streams vacíos → toList',
    run: () =>
      SimStream.of(1, 2, 3, 4)
        .flatMap('n -> n % 2 == 0 ? Stream.of(n, n * 10) : Stream.empty()', (n) =>
          asNumber(n) % 2 === 0 ? [n, asNumber(n) * 10] : [],
        )
        .toList(),
  },
  'flatmap-limit': {
    title: 'flatMap → limit → toList',
    run: () =>
      SimStream.of(1, 2, 3)
        .flatMap('n -> Stream.of(n, n * 10, n * 100)', (n) => [n, asNumber(n) * 10, asNumber(n) * 100])
        .limit(2)
        .toList(),
  },

  // ---------- collect y Collectors ----------
  'collect-grouping': {
    title: 'collect(groupingBy)',
    run: () =>
      SimStream.of(...NAMES).collect(Collectors.groupingBy('String::length', (s) => String(s).length)),
  },
  'collect-grouping-counting': {
    title: 'collect(groupingBy con counting)',
    run: () =>
      SimStream.of(...NAMES).collect(Collectors.groupingBy('String::length', (s) => String(s).length, 'counting')),
  },
  'collect-partitioning': {
    title: 'collect(partitioningBy)',
    run: () => SimStream.of(5, 3, 8, 1, 9, 2).collect(Collectors.partitioningBy('n -> n > 4', (n) => asNumber(n) > 4)),
  },
  'collect-partitioning-empty': {
    title: 'collect(partitioningBy) con una partición vacía',
    run: () => SimStream.of(5, 3, 8).collect(Collectors.partitioningBy('n -> n > 10', (n) => asNumber(n) > 10)),
  },
  'collect-joining': {
    title: 'collect(joining)',
    run: () => SimStream.of('Ana', 'Luis', 'Marta').collect(Collectors.joining(', ')),
  },
  'collect-joining-prefix': {
    title: 'filter → collect(joining con prefijo y sufijo)',
    run: () =>
      SimStream.of('Ana', 'Luis', 'Marta', 'Mo')
        .filter('s -> s.length() > 3', isLong)
        .collect(Collectors.joining(', ', '[', ']')),
  },
  'collect-tomap': {
    title: 'collect(toMap)',
    run: () =>
      SimStream.of('Ana', 'Luis', 'Marta').collect(
        Collectors.toMap('s -> s', (s) => s, 'String::length', (s) => String(s).length),
      ),
  },
  'collect-tomap-duplicate': {
    title: 'collect(toMap) con una clave repetida',
    run: () =>
      SimStream.of('Ana', 'Luis', 'Bea', 'Marta').collect(
        Collectors.toMap('String::length', (s) => String(s).length, 's -> s', (s) => s),
      ),
  },
  'collect-tomap-merge': {
    title: 'collect(toMap) con función de merge',
    run: () =>
      SimStream.of('Ana', 'Luis', 'Bea', 'Marta').collect(
        Collectors.toMap('String::length', (s) => String(s).length, 's -> s', (s) => s, {
          code: '(a, b) -> a + "-" + b',
          fn: (a, b) => `${a}-${b}`,
        }),
      ),
  },

  // ---------- Portada y lecciones ----------
  'filter-map-toList': {
    title: 'filter → map → toList',
    run: () =>
      SimStream.of(1, 2, 3, 4, 5, 6)
        .filter('n -> n % 2 == 0', (n) => asNumber(n) % 2 === 0)
        .map('n -> n * 10', (n) => asNumber(n) * 10)
        .toList(),
  },
  // Lección de Predicate: dos filter encadenados ≡ filter(largo.and(empiezaPorM)).
  'two-filters': {
    title: 'filter → filter → toList',
    run: () =>
      SimStream.of('Ana', 'Luis', 'Marta', 'Mo')
        .filter('s -> s.length() > 3', (s) => String(s).length > 3)
        .filter('s -> s.startsWith("M")', (s) => String(s).startsWith('M'))
        .toList(),
  },
  // Lección de Function: dos map encadenados ≡ map(longitud.andThen(doble)); el tipo pasa de String a Integer.
  'two-maps': {
    title: 'map → map → toList',
    run: () =>
      SimStream.of('Ana', 'Luis', 'Marta')
        .map('String::length', (s) => String(s).length)
        .map('n -> n * 2', (n) => asNumber(n) * 2)
        .toList(),
  },
  // Lección de BinaryOperator: las tres formas de reduce.
  'reduce-identity': {
    title: 'reduce con identidad',
    run: () => SimStream.of(1, 2, 3, 4).reduce(0, 'Integer::sum', sum),
  },
  'reduce-optional': {
    title: 'reduce sin identidad',
    run: () => SimStream.of(1, 2, 3, 4).reduceOptional('Integer::sum', sum),
  },
  'reduce-empty': {
    title: 'reduce sin identidad sobre un stream vacío',
    run: () => SimStream.empty().reduceOptional('Integer::sum', sum),
  },
} as const satisfies Record<string, Example>;

export type ExampleId = keyof typeof examples;

/** Una opción del selector de ejemplos: solo datos serializables (Astro puede pasarlos a una isla). */
export interface ExampleVariant {
  readonly id: ExampleId;
  readonly label: string;
  /** Fragmento de código que distingue la variante. */
  readonly code: string;
}
