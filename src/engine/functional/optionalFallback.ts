/**
 * `Optional.orElse(T)` frente a `Optional.orElseGet(Supplier<T>)`.
 *
 * En Java los argumentos se evalúan ANTES de invocar el método. Por eso:
 *  - `orElse(nombrePorDefecto())` ejecuta nombrePorDefecto() siempre,
 *    aunque el Optional tenga valor y el resultado se tire.
 *  - `orElseGet(() -> nombrePorDefecto())` solo pasa una lambda; el Optional
 *    llama a get() únicamente si está vacío.
 */

export type FallbackMethod = 'orElse' | 'orElseGet';

export interface FallbackRun {
  readonly method: FallbackMethod;
  readonly present: boolean;
  readonly code: string;
  /** Salida por consola en el orden en que ocurre. */
  readonly log: readonly string[];
  /** ¿Se ejecutó el cálculo costoso nombrePorDefecto()? */
  readonly defaultComputed: boolean;
  /** ¿Se usó el valor calculado como resultado? */
  readonly defaultUsed: boolean;
  readonly result: string;
}

export const PRESENT_VALUE = 'Ana';
export const DEFAULT_VALUE = 'Invitado';

const COMPUTE_LOG = 'nombrePorDefecto(): consultando la base de datos… (lento)';

export function runFallback(method: FallbackMethod, present: boolean): FallbackRun {
  const log: string[] = [];
  let defaultComputed = false;

  const computeDefault = () => {
    defaultComputed = true;
    log.push(COMPUTE_LOG);
    return DEFAULT_VALUE;
  };

  let result: string;
  if (method === 'orElse') {
    // 1) Java evalúa el argumento antes de llamar a orElse.
    const other = computeDefault();
    // 2) orElse: value != null ? value : other
    log.push(`orElse: el Optional ${present ? 'tiene valor' : 'está vacío'}`);
    result = present ? PRESENT_VALUE : other;
  } else {
    // El argumento es una lambda: crearla no ejecuta su cuerpo.
    log.push(`orElseGet: el Optional ${present ? 'tiene valor → no llama a get()' : 'está vacío → llama a get()'}`);
    result = present ? PRESENT_VALUE : computeDefault();
  }

  log.push(`resultado = "${result}"`);
  return {
    method,
    present,
    code:
      method === 'orElse'
        ? 'String nombre = optional.orElse(nombrePorDefecto());'
        : 'String nombre = optional.orElseGet(() -> nombrePorDefecto());',
    log,
    defaultComputed,
    defaultUsed: !present,
    result,
  };
}
