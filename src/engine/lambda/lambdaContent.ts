/**
 * Contenido de la lección de lambdas: test "¿compila?", variables capturadas
 * y referencias a método. Son datos verificados a mano contra javac (Java 17+)
 * más funciones puras para corregir y resumir. TS puro: sin React ni DOM.
 */

// ---------- Formas válidas de escribir una lambda ----------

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

// ---------- ¿Compila? ----------

export interface QuizItem {
  readonly id: string;
  readonly code: string;
  readonly compiles: boolean;
  /** Por qué compila o no (y cómo arreglarlo). */
  readonly explanation: string;
}

export const quizItems: readonly QuizItem[] = [
  {
    id: 'one-param',
    code: 'Function<Integer, Integer> doble = x -> x * 2;',
    compiles: true,
    explanation: 'Un parámetro sin tipo no necesita paréntesis, y un cuerpo de una expresión no necesita `return`.',
  },
  {
    id: 'two-params',
    code: 'BinaryOperator<Integer> suma = (a, b) -> a + b;',
    compiles: true,
    explanation: 'Con dos parámetros los paréntesis son obligatorios.',
  },
  {
    id: 'two-params-no-parens',
    code: 'BinaryOperator<Integer> suma = a, b -> a + b;',
    compiles: false,
    explanation: 'Con más de un parámetro hacen falta paréntesis: `(a, b) -> a + b`.',
  },
  {
    id: 'return-without-braces',
    code: 'Function<Integer, Integer> doble = n -> return n * 2;',
    compiles: false,
    explanation: '`return` solo puede ir dentro de un bloque con llaves: `n -> { return n * 2; }`. O sin `return`: `n -> n * 2`.',
  },
  {
    id: 'block-without-return',
    code: 'Function<Integer, Integer> doble = n -> { n * 2; };',
    compiles: false,
    explanation: 'Dentro de llaves hay sentencias, y `n * 2;` no es una sentencia válida (`not a statement`). Falta el `return`.',
  },
  {
    id: 'no-params',
    code: 'Supplier<String> saludo = () -> "hola";',
    compiles: true,
    explanation: 'Sin parámetros se escriben unos paréntesis vacíos.',
  },
  {
    id: 'mixed-types',
    code: 'BinaryOperator<Integer> suma = (Integer a, b) -> a + b;',
    compiles: false,
    explanation: 'O todos los parámetros llevan tipo o ninguno: `(Integer a, Integer b)` o `(a, b)`.',
  },
  {
    id: 'var-params',
    code: 'BinaryOperator<Integer> suma = (var a, var b) -> a + b;',
    compiles: true,
    explanation: 'Desde Java 11 se puede usar `var` en los parámetros (útil para añadirles anotaciones).',
  },
  {
    id: 'void-body',
    code: 'Consumer<String> imprimir = s -> System.out.println(s);',
    compiles: true,
    explanation: 'El cuerpo puede ser una llamada a un método void si la interfaz devuelve `void`, como `Consumer`.',
  },
  {
    id: 'var-lambda',
    code: 'var doble = x -> x * 2;',
    compiles: false,
    explanation:
      'Una lambda no tiene tipo propio: siempre implementa una interfaz funcional, y con `var` Java no sabe cuál. Hay que declarar el tipo: `Function<Integer, Integer> doble = x -> x * 2;`',
  },
];

export interface QuizScore {
  readonly answered: number;
  readonly correct: number;
  readonly total: number;
}

/** ¿Acertó el usuario? */
export function isCorrect(item: QuizItem, answer: boolean): boolean {
  return item.compiles === answer;
}

/** Resumen de las respuestas dadas (id → "compila" sí/no). */
export function score(items: readonly QuizItem[], answers: Readonly<Record<string, boolean>>): QuizScore {
  let answered = 0;
  let correct = 0;
  for (const item of items) {
    const answer = answers[item.id];
    if (answer === undefined) continue;
    answered++;
    if (isCorrect(item, answer)) correct++;
  }
  return { answered, correct, total: items.length };
}

// ---------- Variables capturadas ----------

export interface CaptureScenario {
  readonly id: string;
  readonly title: string;
  readonly code: string;
  readonly compiles: boolean;
  /** Mensaje real de javac cuando no compila. */
  readonly error?: string;
  readonly explanation: string;
  /** Alternativa correcta cuando no compila. */
  readonly fix?: string;
}

/** Mensaje de javac para variables capturadas que no son effectively final. */
export const CAPTURE_ERROR = 'local variables referenced from a lambda expression must be final or effectively final';

export const captureScenarios: readonly CaptureScenario[] = [
  {
    id: 'read',
    title: 'Leer una variable',
    code: 'int minimo = 3;\nList<Integer> grandes = numeros.stream()\n        .filter(n -> n > minimo)\n        .toList();',
    compiles: true,
    explanation:
      'La lambda captura `minimo`. Como nunca se modifica, es "effectively final" (final aunque no lleve la palabra) y se puede usar.',
  },
  {
    id: 'reassign-after',
    title: 'Modificarla después',
    code: 'int minimo = 3;\nList<Integer> grandes = numeros.stream()\n        .filter(n -> n > minimo)\n        .toList();\nminimo = 5;',
    compiles: false,
    error: CAPTURE_ERROR,
    explanation:
      'Basta con reasignar `minimo` en cualquier punto del método para que deje de ser effectively final, aunque sea después de la lambda.',
    fix: 'int minimo = 3;\nList<Integer> grandes = numeros.stream()\n        .filter(n -> n > minimo)\n        .toList();\n// usa otra variable\nint otroMinimo = 5;',
  },
  {
    id: 'modify-inside',
    title: 'Modificarla dentro',
    code: 'int contador = 0;\nnumeros.forEach(n -> contador++);',
    compiles: false,
    error: CAPTURE_ERROR,
    explanation:
      'La lambda recibe una copia del valor, no la variable: si pudiera cambiarla, el cambio se perdería (o daría problemas con varios hilos). Por eso Java lo prohíbe.',
    fix: '// deja que el stream lo calcule\nlong contador = numeros.stream().count();',
  },
];

// ---------- Referencias a método ----------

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
