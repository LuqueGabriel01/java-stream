// Detecta espacios perdidos en el HTML generado.
//
// Astro elimina el salto de línea entre una palabra al final de una línea y una
// etiqueta inline al principio de la siguiente, produciendo cosas como
// "operaciones<strong>intermedias</strong>". Solución en el .astro: `{' '}`.
//
// Se ejecuta automáticamente tras `npm run build` (script "postbuild").
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const INLINE = '(?:code|strong|em|a|kbd)';
// palabra o puntuación de cierre pegada a una etiqueta inline que abre
const before = new RegExp(`[\\p{L}\\p{N}.,:;!?]<${INLINE}[\\s>]`, 'gu');

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return path.endsWith('.html') ? [path] : [];
  });
}

/** Quita bloques donde el espaciado es literal (<pre>) o no es texto (<script>, <style>). */
function stripLiteralBlocks(html) {
  return html.replace(/<(pre|script|style)[\s\S]*?<\/\1>/g, '');
}

let problems = 0;
for (const file of htmlFiles(DIST)) {
  const html = stripLiteralBlocks(readFileSync(file, 'utf8'));
  for (const match of html.matchAll(before)) {
    const context = html.slice(Math.max(0, match.index - 40), match.index + 40).replace(/\s+/g, ' ');
    console.error(`✗ ${file}: falta un espacio → …${context}…`);
    problems++;
  }
}

if (problems > 0) {
  console.error(`\n${problems} espacio(s) perdido(s). Añade {' '} al final de la línea en el .astro correspondiente.`);
  process.exit(1);
}
console.log('✓ check-spacing: sin espacios perdidos.');
