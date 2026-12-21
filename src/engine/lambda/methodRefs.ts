/**
 * Los cuatro tipos de referencia a método y su lambda equivalente.
 * Datos verificados contra javac (Java 17+) por scripts/verify-java.mjs. TS puro: sin React ni DOM.
 */

export interface MethodRefKind {
  readonly id: string;
  readonly kind: string;
  readonly reference: string;
  readonly lambda: string;
  /** Interfaz funcional de ejemplo para que el código tenga tipo. */
  readonly target: string;
  readonly explanation: string;
}

export const methodRefKinds: readonly MethodRefKind[] = [
  {
    id: 'static',
    kind: 'Método estático',
    reference: 'Integer::parseInt',
    lambda: 's -> Integer.parseInt(s)',
    target: 'Function<String, Integer>',
    explanation: '`Clase::métodoEstático`. El parámetro de la lambda se pasa como argumento.',
  },
  {
    id: 'bound',
    kind: 'Método de un objeto concreto',
    reference: 'System.out::println',
    lambda: 'x -> System.out.println(x)',
    target: 'Consumer<String>',
    explanation: '`objeto::método`. Se llama al método sobre ese objeto (`System.out`) con el parámetro como argumento.',
  },
  {
    id: 'unbound',
    kind: 'Método de instancia de un tipo',
    reference: 'String::length',
    lambda: 's -> s.length()',
    target: 'Function<String, Integer>',
    explanation:
      '`Clase::métodoDeInstancia`. El primer parámetro es el objeto sobre el que se llama al método. Es el que más confunde: se parece a uno estático, pero no lo es.',
  },
  {
    id: 'constructor',
    kind: 'Constructor',
    reference: 'ArrayList::new',
    lambda: '() -> new ArrayList<>()',
    target: 'Supplier<List<String>>',
    explanation: '`Clase::new`. Crea un objeto nuevo cada vez que se llama.',
  },
];

/** Declaración Java completa con una u otra forma (en dos líneas para que se vea en tarjetas estrechas). */
export function methodRefDeclaration(ref: MethodRefKind, useLambda: boolean): string {
  return `${ref.target} f =\n        ${useLambda ? ref.lambda : ref.reference};`;
}
