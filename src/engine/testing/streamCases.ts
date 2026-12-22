/**
 * Convierte una traza del simulador en un caso para la JVM: el código Java que muestra el visor
 * y lo que Java debería imprimir según el simulador (solo tests, no la web).
 */
import { printedLines } from '@/engine/stream/simulation/simulate';
import { toJavaLines } from '@/engine/stream/presentation/javaCode';
import { formatReduction } from '@/engine/stream/presentation/describe';
import type { Trace } from '@/engine/stream/simulation/types';
import type { JvmCase } from '@/engine/testing/jvm';

export interface StreamCase extends JvmCase {
  readonly key: string;
  readonly expected: readonly string[];
}

export function streamCase(key: string, trace: Trace, elementType?: string): StreamCase {
  const code = toJavaLines(trace, elementType)
    .map((l) => l.text)
    .join('\n');
  const terminal = trace.definition.terminal.kind;
  const printsResult = terminal !== 'forEach';

  const expected = printedLines(trace.events);
  if (terminal === 'toList') expected.push(`[${trace.result.join(', ')}]`);
  else if (printsResult && trace.reduction) expected.push(formatReduction(trace.reduction));

  return { key, body: `${code}\n${printsResult ? '    System.out.println(result);' : ''}`, expected };
}

/** Diferencias entre lo que imprimió Java y lo que esperaba el simulador, legibles. */
export function mismatches(cases: readonly StreamCase[], outputs: readonly (readonly string[])[]): string[] {
  return cases
    .map((c, i) => ({ c, got: outputs[i] ?? [] }))
    .filter(({ c, got }) => JSON.stringify(got) !== JSON.stringify(c.expected))
    .map(({ c, got }) => `${c.key}\n  Java:      ${JSON.stringify(got)}\n  simulador: ${JSON.stringify(c.expected)}`);
}
