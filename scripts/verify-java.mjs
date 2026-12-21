// Compila con javac el código Java que muestra la lección de lambdas y comprueba
// que compila (o falla) exactamente como dice la web.
//
//   npm run verify:java
//
// Requiere un JDK 17+ en el PATH. Se ejecuta con --experimental-strip-types para
// poder importar directamente los .ts del motor (no tienen imports propios).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { codeAt, predicateDesugaring } from '../src/engine/lambda/desugar.ts';
import { captureScenarios } from '../src/engine/lambda/capture.ts';
import { lambdaForms } from '../src/engine/lambda/forms.ts';
import { methodRefDeclaration, methodRefKinds } from '../src/engine/lambda/methodRefs.ts';
import { quizItems } from '../src/engine/lambda/quiz.ts';

const RELEASE = '17';

try {
  execFileSync('javac', ['-version'], { stdio: 'ignore' });
} catch {
  console.error('✗ verify-java: no se encuentra javac en el PATH (hace falta un JDK 17+).');
  process.exit(1);
}

/** Casos a comprobar: código, si debe compilar y, opcionalmente, el error esperado. */
const cases = [
  ...predicateDesugaring.steps.map((_, i) => ({
    name: `desugar paso ${i}`,
    code: codeAt(predicateDesugaring, i),
    compiles: true,
  })),
  ...lambdaForms.map((f, i) => ({ name: `forma ${i}: ${f.code}`, code: `${f.target} f = ${f.code};`, compiles: true })),
  ...quizItems.map((q) => ({ name: `quiz ${q.id}`, code: q.code, compiles: q.compiles })),
  ...captureScenarios.flatMap((s) => [
    { name: `captura ${s.id}`, code: s.code, compiles: s.compiles, error: s.error },
    ...(s.fix ? [{ name: `captura ${s.id} (arreglo)`, code: s.fix, compiles: true }] : []),
  ]),
  ...methodRefKinds.flatMap((m) => [
    { name: `referencia ${m.id}`, code: methodRefDeclaration(m, false), compiles: true },
    { name: `referencia ${m.id} (lambda)`, code: methodRefDeclaration(m, true), compiles: true },
  ]),
];

const dir = mkdtempSync(join(tmpdir(), 'verify-java-'));

/** Envuelve el fragmento en un método con las variables que usan los ejemplos. */
function javaFile(className, code) {
  return [
    'import java.util.*;',
    'import java.util.function.*;',
    'import java.util.stream.*;',
    `class ${className} {`,
    '  void run(List<Integer> numeros) {',
    code
      .split('\n')
      .map((l) => '    ' + l)
      .join('\n'),
    '  }',
    '}',
    '',
  ].join('\n');
}

function compile(files) {
  return spawnSync('javac', ['--release', RELEASE, '-d', join(dir, 'out'), ...files], { encoding: 'utf8' });
}

let failures = 0;
try {
  const files = cases.map((c, i) => {
    const className = `Caso${i}`;
    const path = join(dir, `${className}.java`);
    writeFileSync(path, javaFile(className, c.code));
    return { ...c, path };
  });

  // Los que deben compilar: una sola invocación de javac (rápido).
  const ok = files.filter((f) => f.compiles);
  const result = compile(ok.map((f) => f.path));
  if (result.status !== 0) {
    // Si falla el lote, se repite uno a uno para saber cuál.
    for (const f of ok) {
      const r = compile([f.path]);
      if (r.status !== 0) {
        failures++;
        console.error(`✗ ${f.name}: debería compilar y no compila\n${f.code}\n${r.stderr}`);
      }
    }
  }

  // Los que NO deben compilar: uno a uno.
  for (const f of files.filter((c) => !c.compiles)) {
    const r = compile([f.path]);
    if (r.status === 0) {
      failures++;
      console.error(`✗ ${f.name}: la web dice que no compila, pero compila\n${f.code}`);
    } else if (f.error && !r.stderr.includes(f.error)) {
      failures++;
      console.error(`✗ ${f.name}: falla, pero no con el error esperado "${f.error}"\n${r.stderr}`);
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}

if (failures > 0) {
  console.error(`\n${failures} caso(s) no coinciden con javac.`);
  process.exit(1);
}
console.log(`✓ verify-java: ${cases.length} fragmentos coinciden con javac (--release ${RELEASE}).`);
