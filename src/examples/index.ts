import { SimStream, type Trace, type Value } from '../engine';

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

export const examples = {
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
