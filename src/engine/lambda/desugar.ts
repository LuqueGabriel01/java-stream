/**
 * Transformación paso a paso de una clase anónima en una lambda.
 *
 * El código se modela como una lista de fragmentos. Cada fragmento está
 * presente desde el paso `from` (incluido) hasta el paso `until` (excluido).
 * Así, el código de cualquier paso es una función pura y podemos marcar:
 *  - lo que acaba de aparecer en este paso (`from === paso`)
 *  - lo que sobra y desaparecerá en el siguiente (`until === paso + 1`)
 * TS puro: sin React ni DOM.
 */

export interface Fragment {
  readonly text: string;
  readonly from: number;
  readonly until: number;
}

export interface DesugarStep {
  readonly title: string;
  /** Por qué sobra lo que está marcado en este paso (o resumen, en el último). */
  readonly explanation: string;
}

export interface Desugaring {
  readonly fragments: readonly Fragment[];
  readonly steps: readonly DesugarStep[];
}

export type FragmentState = 'kept' | 'added' | 'removing';

export interface RenderedFragment {
  readonly text: string;
  readonly state: FragmentState;
}

const NEVER = Number.POSITIVE_INFINITY;

/** Fragmentos visibles en `step`, con su estado para resaltarlos. */
export function renderStep(d: Desugaring, step: number): RenderedFragment[] {
  if (!Number.isInteger(step) || step < 0 || step >= d.steps.length) {
    throw new RangeError(`Paso inválido: ${step}`);
  }
  return d.fragments
    .filter((f) => f.from <= step && step < f.until)
    .map((f) => ({
      text: f.text,
      state: f.until === step + 1 ? 'removing' : f.from === step && step > 0 ? 'added' : 'kept',
    }));
}

/** Código Java completo en `step`. */
export function codeAt(d: Desugaring, step: number): string {
  return renderStep(d, step)
    .map((f) => f.text)
    .join('');
}

/**
 * Predicate<Integer> como clase anónima → lambda mínima.
 * Paso 0: clase anónima (Java 7)
 * Paso 1: lambda con tipo y bloque
 * Paso 2: sin tipo del parámetro
 * Paso 3: cuerpo de una sola expresión
 * Paso 4: sin paréntesis (un único parámetro)
 */
export const predicateDesugaring: Desugaring = {
  fragments: [
    { text: 'Predicate<Integer> esPar = ', from: 0, until: NEVER },
    { text: 'new Predicate<Integer>() {\n    @Override\n    public boolean test', from: 0, until: 1 },
    { text: '(', from: 0, until: 4 },
    { text: 'Integer ', from: 0, until: 2 },
    { text: 'n', from: 0, until: NEVER },
    { text: ')', from: 0, until: 4 },
    { text: ' ->', from: 1, until: NEVER },
    { text: ' {\n', from: 0, until: 3 },
    { text: '    ', from: 0, until: 1 },
    { text: '    return ', from: 0, until: 3 },
    { text: ' ', from: 3, until: NEVER },
    { text: 'n % 2 == 0', from: 0, until: NEVER },
    { text: ';\n', from: 0, until: 3 },
    { text: '    }\n', from: 0, until: 1 },
    { text: '}', from: 0, until: 3 },
    { text: ';', from: 0, until: NEVER },
  ],
  steps: [
    {
      title: 'Clase anónima (antes de Java 8)',
      explanation:
        'Para pasar un comportamiento había que crear una clase anónima completa. Pero `Predicate` solo tiene un método abstracto, `test`: el compilador ya sabe qué método estás implementando. El `new`, el nombre del método y `@Override` no aportan nada.',
    },
    {
      title: 'Lambda con tipo y bloque',
      explanation:
        'Ya es una lambda válida: parámetros, flecha (`->`) y cuerpo. El tipo `Integer` también sobra: como la variable es un `Predicate<Integer>`, el compilador infiere que `n` es un `Integer`.',
    },
    {
      title: 'Sin tipo en el parámetro',
      explanation:
        'El cuerpo es una única expresión que se devuelve. En ese caso las llaves, el `return` y el punto y coma interior sobran: la lambda devuelve directamente el valor de la expresión.',
    },
    {
      title: 'Cuerpo de una sola expresión',
      explanation: 'Con un único parámetro sin tipo, los paréntesis también son opcionales.',
    },
    {
      title: 'Lambda mínima',
      explanation:
        'Es exactamente el mismo Predicate que la clase anónima del principio: hace lo mismo y se usa igual (`esPar.test(4)` → `true`). Solo ha cambiado cuánto hay que escribir.',
    },
  ],
};
