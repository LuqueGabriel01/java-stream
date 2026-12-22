/**
 * Utilidades para los tests que comparan el simulador con la JVM real (solo tests, no la web).
 *
 * `runCases` compila y ejecuta de una vez muchos fragmentos de Java (uno por método) y devuelve
 * lo que imprimió cada uno, para compararlo con lo que dice el simulador.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const hasJava = spawnSync('javac', ['-version']).status === 0 && spawnSync('java', ['-version']).status === 0;

/** En CI (GitHub Actions define CI=true) la falta de Java debe ser un error, no un salto silencioso. */
export const requireJava = process.env['CI'] === 'true';

export interface JvmCase {
  /** Cuerpo de un método estático `void`: lo que imprima con System.out es la salida del caso. */
  readonly body: string;
}

export interface JvmRun {
  readonly compileErrors: string;
  readonly runErrors: string;
  /** Líneas impresas por cada caso, en el mismo orden que `cases`. */
  readonly outputs: readonly (readonly string[])[];
}

export function runCases(className: string, cases: readonly JvmCase[], imports: readonly string[]): JvmRun {
  const methods = cases.map((c, i) => `  static void c${i}() {\n${c.body}\n  }`).join('\n');
  const calls = cases.map((_, i) => `    System.out.println("##${i}"); c${i}();`).join('\n');
  const source = `${imports.map((i) => `import ${i};`).join('\n')}\n\npublic class ${className} {\n${methods}\n  public static void main(String[] args) {\n${calls}\n  }\n}\n`;

  const dir = mkdtempSync(join(tmpdir(), 'jvm-'));
  try {
    const file = join(dir, `${className}.java`);
    writeFileSync(file, source);
    const javac = spawnSync('javac', ['--release', '17', '-d', dir, file], { encoding: 'utf8' });
    if (javac.status !== 0) return { compileErrors: javac.stderr, runErrors: '', outputs: [] };
    const java = spawnSync('java', ['-cp', dir, className], { encoding: 'utf8' });

    const outputs: string[][] = cases.map(() => []);
    let current = -1;
    const lines = java.stdout.replace(/\r/g, '').split('\n');
    if (lines.at(-1) === '') lines.pop(); // el salto de línea final
    // Las líneas vacías cuentan: p. ej. joining sobre un stream vacío imprime "".
    for (const line of lines) {
      const m = /^##(\d+)$/.exec(line);
      if (m) current = Number(m[1]);
      else if (current >= 0) outputs[current]!.push(line);
    }
    return { compileErrors: '', runErrors: java.status === 0 ? '' : java.stderr, outputs };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
