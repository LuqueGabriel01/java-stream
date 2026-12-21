/**
 * Test "¿compila?": lambdas con su respuesta real y la corrección.
 * Datos verificados contra javac (Java 17+) por scripts/verify-java.mjs. TS puro: sin React ni DOM.
 */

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
