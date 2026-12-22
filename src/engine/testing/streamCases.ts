/**
 * Convierte una traza del simulador en un caso para la JVM: el código Java que muestra el visor
 * y lo que Java debería imprimir según el simulador (solo tests, no la web).
 */
import { printedLines } from '@/engine/stream/simulation/simulate';
import { toJavaLines } from '@/engine/stream/presentation/javaCode';
import { formatReduction } from '@/engine/stream/presentation/describe';
import { formatCollection } from '@/engine/stream/collectors/collectors';
import type { Trace } from '@/engine/stream/simulation/types';
import type { JvmCase } from '@/engine/testing/jvm';

export interface StreamCase extends JvmCase {
  readonly key: string;
  readonly expected: readonly string[];
}

export function streamCase(key: string, trace: Trace, elementType?: string, resultType?: string): StreamCase {
  const code = toJavaLines(trace, elementType, resultType)
    .map((l) => l.text)
    .join('\n');
  const terminal = trace.definition.terminal.kind;
  const printsResult = terminal !== 'forEach';

  const expected = printedLines(trace.events);
  if (trace.exception) expected.push(trace.exception);
  else if (terminal === 'toList') expected.push(`[${trace.result.join(', ')}]`);
  else if (trace.collection) expected.push(formatCollection(trace.collection));
  else if (printsResult && trace.reduction) expected.push(formatReduction(trace.reduction));

  // try/catch: si el stream lanza una excepción, se imprime como `System.out.println(e)`.
  const body = `    try {\n${code}\n${printsResult ? '    System.out.println(result);\n' : ''}    } catch (RuntimeException e) {\n      System.out.println(e);\n    }`;
  return { key, body, expected };
}

/** Diferencias entre lo que imprimió Java y lo que esperaba el simulador, legibles. */
export function mismatches(cases: readonly StreamCase[], outputs: readonly (readonly string[])[]): string[] {
  return cases
    .map((c, i) => ({ c, got: outputs[i] ?? [] }))
    .filter(({ c, got }) => JSON.stringify(got) !== JSON.stringify(c.expected))
    .map(({ c, got }) => `${c.key}\n  Java:      ${JSON.stringify(got)}\n  simulador: ${JSON.stringify(c.expected)}`);
}
