/**
 * Formas válidas de escribir una lambda (sección "Anatomía").
 * Datos verificados contra javac (Java 17+) por scripts/verify-java.mjs. TS puro: sin React ni DOM.
 */

export interface LambdaForm {
  readonly code: string;
  readonly text: string;
  /** Interfaz funcional con la que se comprueba que compila. */
  readonly target: string;
}

export const lambdaForms: readonly LambdaForm[] = [
  { code: '() -> 42', text: 'Sin parámetros: paréntesis vacíos.', target: 'Supplier<Integer>' },
  { code: 'n -> n * 2', text: 'Un parámetro: los paréntesis son opcionales.', target: 'Function<Integer, Integer>' },
  { code: '(a, b) -> a + b', text: 'Varios parámetros: paréntesis obligatorios.', target: 'BinaryOperator<Integer>' },
  {
    code: '(String s) -> s.length()',
    text: 'Con tipo explícito (normalmente se omite).',
    target: 'Function<String, Integer>',
  },
  {
    code: 'n -> { int d = n * 2; return d + 1; }',
    text: 'Bloque con varias sentencias: llaves y return.',
    target: 'Function<Integer, Integer>',
  },
  {
    code: 's -> System.out.println(s)',
    text: 'Cuerpo que no devuelve nada, para interfaces void.',
    target: 'Consumer<String>',
  },
];
