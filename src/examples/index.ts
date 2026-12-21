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
} as const;

export type ExampleId = keyof typeof examples;
