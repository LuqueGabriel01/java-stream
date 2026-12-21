/** Catálogo de lecciones de interfaces funcionales (orden de aprendizaje). */
export interface FunctionalInterfaceLesson {
  readonly slug: string;
  readonly name: string;
  readonly method: string;
  readonly takes: string;
  readonly returns: string;
  readonly available: boolean;
}

export const functionalInterfaces: readonly FunctionalInterfaceLesson[] = [
  { slug: 'supplier', name: 'Supplier<T>', method: 'T get()', takes: 'Nada', returns: 'Un T', available: true },
  { slug: 'consumer', name: 'Consumer<T>', method: 'void accept(T t)', takes: 'Un T', returns: 'Nada', available: false },
  { slug: 'predicate', name: 'Predicate<T>', method: 'boolean test(T t)', takes: 'Un T', returns: 'boolean', available: false },
  { slug: 'function', name: 'Function<T, R>', method: 'R apply(T t)', takes: 'Un T', returns: 'Un R', available: false },
  {
    slug: 'binary-operator',
    name: 'BinaryOperator<T>',
    method: 'T apply(T t1, T t2)',
    takes: 'Dos T',
    returns: 'Un T',
    available: false,
  },
];
