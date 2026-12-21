import { SimStream, type Value } from '../engine';

/**
 * Ejemplos predefinidos.
 *
 * Viven aquí (y no en las páginas .astro) porque contienen funciones:
 * Astro serializa a JSON las props de las islas React y las lambdas
 * no se pueden serializar. La página solo pasa el `id` del ejemplo.
 */
export const examples = {
  'filter-map-toList': {
    title: 'filter → map → toList',
    pipeline: SimStream.of(1, 2, 3, 4, 5, 6)
      .filter('n -> n % 2 == 0', (n: Value) => (n as number) % 2 === 0)
      .map('n -> n * 10', (n: Value) => (n as number) * 10),
  },
  // Lección de Predicate: dos filter encadenados ≡ filter(largo.and(empiezaPorM)).
  'two-filters': {
    title: 'filter → filter → toList',
    pipeline: SimStream.of('Ana', 'Luis', 'Marta', 'Mo')
      .filter('s -> s.length() > 3', (s: Value) => String(s).length > 3)
      .filter('s -> s.startsWith("M")', (s: Value) => String(s).startsWith('M')),
  },
  // Lección de Function: dos map encadenados ≡ map(longitud.andThen(doble)); el tipo pasa de String a Integer.
  'two-maps': {
    title: 'map → map → toList',
    pipeline: SimStream.of('Ana', 'Luis', 'Marta')
      .map('String::length', (s: Value) => String(s).length)
      .map('n -> n * 2', (n: Value) => (n as number) * 2),
  },
} as const;

export type ExampleId = keyof typeof examples;
