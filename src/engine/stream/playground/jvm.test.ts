/**
 * Prueba diferencial contra la JVM real: genera TODAS las combinaciones del playground
 * (fuente + hasta 2 piezas intermedias + terminal), las convierte en código Java con la
 * misma función que usa el visor (toJavaLines), las compila y ejecuta con el JDK, y compara
 * lo que imprime Java con lo que dice el simulador (consola de peek/forEach + resultado).
 *
 * Si no hay JDK en el PATH, se salta. En CI se instala Java antes de los tests.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { printedLines } from '@/engine/stream/simulation/simulate';
import { toJavaLines } from '@/engine/stream/presentation/javaCode';
import { formatReduction } from '@/engine/stream/presentation/describe';
import type { Trace } from '@/engine/stream/simulation/types';
import { intermediateBlocks, sources, terminalBlocks } from './blocks';
import { addBlock, availability, draftKey, elementTypeAtEnd, run, type Draft } from './compose';

const hasJava = spawnSync('javac', ['-version']).status === 0 && spawnSync('java', ['-version']).status === 0;

/** Todos los borradores ejecutables con hasta `depth` piezas intermedias. */
function allDrafts(depth: number): Draft[] {
  const out: Draft[] = [];
  const grow = (d: Draft, left: number) => {
    for (const t of terminalBlocks) if (availability(d, t.id).ok) out.push(addBlock(d, t.id));
    if (left === 0) return;
    for (const b of intermediateBlocks) if (availability(d, b.id).ok) grow(addBlock(d, b.id), left - 1);
  };
  for (const s of sources) grow({ sourceId: s.id, blockIds: [] }, depth);
  return out;
}

/** Lo que imprimiría Java, según el simulador. */
function expectedOutput(trace: Trace): string[] {
  const lines = printedLines(trace.events);
  const t = trace.definition.terminal.kind;
  if (t === 'toList') lines.push(`[${trace.result.join(', ')}]`);
  else if (t !== 'forEach' && trace.reduction) lines.push(formatReduction(trace.reduction));
  return lines;
}

// En local, sin JDK la prueba se salta. En CI (GitHub Actions define CI=true) tiene que ejecutarse:
// si faltara Java, que falle en vez de pasar en silencio sin haber comprobado nada.
it.runIf(process.env['CI'] === 'true')('en CI hay JDK disponible', () => {
  expect(hasJava, 'Instala Java antes de los tests (actions/setup-java)').toBe(true);
});

describe.skipIf(!hasJava)('el simulador coincide con la JVM real', () => {
  it('en todas las combinaciones de hasta 2 piezas intermedias', { timeout: 180_000 }, () => {
    const drafts = allDrafts(2);
    expect(drafts.length).toBeGreaterThan(300); // que de verdad se prueban muchas

    const cases = drafts.map((d) => {
      const trace = run(d);
      const code = toJavaLines(trace, elementTypeAtEnd(d))
        .map((l) => l.text)
        .join('\n');
      const printsResult = trace.definition.terminal.kind !== 'forEach';
      return { key: draftKey(d), code, printsResult, expected: expectedOutput(trace) };
    });

    const methods = cases
      .map((c, i) => `  static void c${i}() {\n${c.code}\n${c.printsResult ? '    System.out.println(result);\n' : ''}  }`)
      .join('\n');
    const calls = cases.map((_, i) => `    System.out.println("##${i}"); c${i}();`).join('\n');
    const source = `import java.util.*;\nimport java.util.stream.*;\n\npublic class PlaygroundJvm {\n${methods}\n  public static void main(String[] args) {\n${calls}\n  }\n}\n`;

    const dir = mkdtempSync(join(tmpdir(), 'playground-jvm-'));
    try {
      writeFileSync(join(dir, 'PlaygroundJvm.java'), source);
      const javac = spawnSync('javac', ['--release', '17', '-d', dir, join(dir, 'PlaygroundJvm.java')], { encoding: 'utf8' });
      expect(javac.stderr, 'el código Java generado debe compilar').toBe('');
      const java = spawnSync('java', ['-cp', dir, 'PlaygroundJvm'], { encoding: 'utf8' });
      expect(java.status, java.stderr).toBe(0);

      // Salida de Java agrupada por caso.
      const actual = new Map<number, string[]>();
      let current = -1;
      for (const line of java.stdout.replace(/\r/g, '').split('\n')) {
        const m = /^##(\d+)$/.exec(line);
        if (m) actual.set((current = Number(m[1])), []);
        else if (current >= 0 && line !== '') actual.get(current)!.push(line);
      }

      const mismatches = cases
        .map((c, i) => ({ ...c, got: actual.get(i) ?? [] }))
        .filter((c) => JSON.stringify(c.got) !== JSON.stringify(c.expected))
        .map((c) => `${c.key}\n  Java:      ${JSON.stringify(c.got)}\n  simulador: ${JSON.stringify(c.expected)}`);
      expect(mismatches, mismatches.join('\n')).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
