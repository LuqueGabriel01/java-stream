/**
 * Variables capturadas (effectively final): casos y error real de javac.
 * Datos verificados contra javac (Java 17+) por scripts/verify-java.mjs. TS puro: sin React ni DOM.
 */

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
