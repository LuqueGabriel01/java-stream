# CLAUDE.md

Web estática educativa que explica el API Stream de Java de forma visual e interactiva.
Se publica en GitHub Pages: https://luquegabriel01.github.io/java-stream-explorer/
Repositorio: `LuqueGabriel01/java-stream-explorer`.

El autor es desarrollador backend Java junior: al proponer cambios de frontend, explica brevemente
las decisiones no obvias (Astro, React, CSS, accesibilidad).

## Stack

- **Astro** (sitio estático) + **islas React** para lo interactivo, todo en **TypeScript estricto**
  (`astro/tsconfigs/strictest`).
- **Vitest** para tests. **CSS propio** (variables en `src/styles/global.css` + CSS Modules por componente). Sin Tailwind.
- Sin backend y sin ejecutar Java: el comportamiento de los streams **se simula** en TypeScript.
- Node 22 (`.nvmrc`), npm. TypeScript fijado a 6.x porque `@astrojs/check` aún no soporta TS 7.

## Comandos

```sh
npm install
npm run dev        # servidor local → http://localhost:4321/java-stream-explorer/
npm test           # tests del motor (vitest run)
npm run test:watch
npm run build      # astro check (tipos) + astro build → dist/ + postbuild (check-spacing)
npm run preview    # sirve dist/
npm run verify:java  # compila con javac (JDK 17+) el código Java de la lección de lambdas
```

Antes de dar algo por terminado: `npm test`, `npm run build` y, si tocas `src/engine/lambda/`,
`npm run verify:java`, sin errores ni warnings.

- `postbuild` ejecuta `scripts/check-spacing.mjs`, que falla si el HTML tiene espacios perdidos (ver reglas).
- `verify:java` comprueba que todo lo que la lección de lambdas dice que compila (o no) coincide con `javac
  --release 17`, incluido el mensaje de error de las variables capturadas. Corre también en CI (setup-java).
  Si añades código Java afirmando que compila o no, añádelo a los datos que lee este script.
- **No edites código con `sed`/`node -e` con comillas y acentos graves anidados**: la shell ha metido saltos
  de línea reales dentro de cadenas varias veces. Usa la herramienta de edición.
- Astro solo permite **un** `astro dev` por proyecto. Si el autor ya tiene uno abierto, no lo sustituyas
  (`--force`): verifica con `npm run build` + `npm run preview` (usará otro puerto).
- Si en `astro dev` una isla desaparece con `_jsxDEV is not a function`, es la caché de dependencias de Vite
  desfasada tras añadir archivos: reiniciar `npm run dev` (o `npx astro dev --force`).

## Mapa: dónde está cada cosa

El código está organizado **por área**, con el mismo nombre en cada capa:
`engine/<área>` (lógica) ↔ `components/<área>` (React) ↔ `pages/…` (rutas). Áreas: `stream`, `functional`, `lambda`.
Imports entre carpetas con el alias **`@/` = `src/`** (`@/engine/stream`); dentro de la misma carpeta, `./`.

| Quiero tocar… | Lógica (engine) | Visual (components) | Página / datos |
|---|---|---|---|
| Simulación de streams (operaciones, eventos) | `engine/stream/simulate.ts`, `types.ts`, `stream.ts` (API `SimStream`) | — | — |
| Lo que se ve en cada paso del visor | `engine/stream/snapshot.ts` | `components/stream/StageLanes.tsx` | — |
| Código Java del visor / narración | `engine/stream/javaCode.ts`, `describe.ts` | `components/stream/CodePanel.tsx` | — |
| Controles del visor (play, velocidad, consola) | — | `components/stream/PipelinePlayer.tsx`, `usePlayer.ts` | — |
| Un ejemplo del visor | — | — | `data/streamExamples.ts` (+ `.test.ts`) |
| Selector de ejemplos del visor | — | `components/stream/PipelineExamples.tsx` | — |
| Página de una operación (filter, map…) | — | — | `data/operations.ts` → `pages/operaciones/[slug].astro` |
| Lección de una interfaz funcional | `engine/functional/<interfaz>.ts` | `components/functional/<Interfaz>Playground.tsx` | `pages/interfaces-funcionales/<slug>.astro`, `data/functionalInterfaces.ts` |
| Máquina entra → caja → sale | — | `components/functional/FunctionalMachine.tsx` | — |
| Lección de lambdas | `engine/lambda/desugar.ts`, `lambdaContent.ts` | `components/lambda/*` | `pages/lambdas.astro` |
| Esqueleto de lección (migas, paginador) | — | `components/common/LessonPager.astro` | `layouts/LessonLayout.astro` |
| Cabecera, menú, pie | — | — | `layouts/BaseLayout.astro` |
| Colores, espaciado, tipografía | — | — | `styles/global.css` (tokens) |
| Estilos de las páginas de lección | — | — | `styles/lesson.css` |

**Estilos:** cada componente tiene su CSS Module al lado (`X.tsx` ↔ `X.module.css`) y cada área un
`shared.module.css` con lo común. En el componente: `import ui from './shared.module.css'` (común) e
`import styles from './X.module.css'` (propio). Los `@keyframes` son locales a cada módulo: si un módulo
usa una animación, debe definirla él.

**Tests:** al lado del código (`*.test.ts`). Los de la simulación están por tema:
`engine/stream/simulate.{basics,stateful,consumers,reduce}.test.ts`, con utilidades en `testUtils.ts`.

```
src/
  engine/                 TS puro: PROHIBIDO importar React, DOM o Astro aquí
    stream/               Motor de streams (index.ts reexporta todo: import … from '@/engine/stream')
    functional/           Una simulación por interfaz funcional (+ optionalFallback.ts)
    lambda/               Lección de lambdas (verificada con javac por scripts/verify-java.mjs)
  data/                   Contenido: catálogos de lecciones, operaciones y ejemplos del visor
  components/
    common/               InlineCode.tsx (islas), RichText.astro (páginas), LessonPager.astro
    stream/               Visor paso a paso
    functional/           FunctionalMachine + una isla por lección
    lambda/               Islas de la lección de lambdas
  layouts/                BaseLayout.astro, LessonLayout.astro
  pages/                  Rutas (no se pueden mover: la ruta sale de la carpeta)
  styles/                 global.css, lesson.css
scripts/                  check-spacing.mjs (postbuild), verify-java.mjs (npm run verify:java)
```

Flujo: `SimStream...toList()` → `Trace` (lista inmutable de eventos) → la UI solo mueve un índice `step`
y pinta `snapshotAt(trace, step)`. Reproducir, pausar y retroceder no recalculan nada.

### Dónde va algo nuevo

- Lógica o simulación → `engine/<área>/` con su `*.test.ts`. Nunca en un componente.
- Texto/datos de una página que se repite (operaciones, catálogos, ejemplos) → `data/`.
- Componente usado por varias áreas → `components/common/`. Si es de un área, en su carpeta.
- Si un archivo pasa de ~250 líneas o mezcla temas, divídelo por tema (como los tests de `simulate`).

### Reglas importantes

- **La lógica va en `src/engine`, nunca en componentes.** Toda regla de comportamiento nueva lleva su test.
- **Las islas React no pueden recibir funciones por props** (Astro serializa las props a JSON). Los pipelines
  con lambdas se definen en `src/data/streamExamples.ts` y la página pasa solo un `exampleId`.
- **Rutas con `base`.** El sitio vive en `/java-stream-explorer/`. Usa `import.meta.env.BASE_URL` para
  enlaces y recursos; nunca rutas absolutas tipo `/favicon.svg`.
- En `.astro`, si una línea de texto termina en palabra y la siguiente empieza por una etiqueta inline
  (`<code>`, `<strong>`, `<em>`, `<a>`), Astro se come el espacio: termina la línea con `{' '}`. También tras
  puntuación (`Consumer.` + `<code>`). El build falla si ocurre (`check-spacing`).
- Las islas React importan su lógica del motor; si un ejemplo de stream es fijo, se puede construir con
  `SimStream` a nivel de módulo dentro de la isla (ver `ConsumerStreamDemo`).

### Lecciones de interfaces funcionales

Patrón seguido por las cinco lecciones (úsalo si se añaden más interfaces, p. ej. BiFunction o UnaryOperator):

1. Motor en `src/engine/functional/<interfaz>.ts`: ejemplos deterministas con lambda en texto Java + función
   pura que simula el comportamiento. Tests en `*.test.ts`.
2. Visual con `FunctionalMachine` (pasar `inputs` y `output`; `output={null}` = `void`, con `voidText`;
   `tone: 'negative'` en un slot para resultados tipo `false`).
3. Página `src/pages/interfaces-funcionales/<slug>.astro` con `<LessonLayout section="interfaces-funcionales"
   slug="…" crumb="…">` (pone migas, `article.lesson`, `lesson.css` y paginador): firma, animación, uso dentro
   de un stream (con el motor real si aplica) y dónde se usa.
4. Marcar `available: true` en `src/data/functionalInterfaces.ts`.
5. Si la interfaz corresponde a una operación de stream (Predicate → `filter`, Function → `map`,
   BinaryOperator → `reduce`), la demo de stream debe salir del motor, no estar escrita a mano.

## Fidelidad a Java (no romper)

El motor replica el modelo de `java.util.stream` (AbstractPipeline / Sink):

1. **Pereza:** las operaciones intermedias no ejecutan nada; todo empieza en la terminal (evento `begin`).
2. **Elemento a elemento:** la fuente empuja cada elemento por toda la cadena antes de leer el siguiente.
3. **`sorted` con estado:** acumula todo en `accept`, ordena (de forma estable) en `end` y entonces emite.
   Su `cancellationRequested()` devuelve siempre `false`: `sorted().limit(n)` lee **toda** la fuente.
4. **`limit` con cortocircuito:** `cancellationRequested()` es true al llegar a 0; la fuente lo comprueba
   **antes** de cada lectura (como `forEachWithCancel`). `limit(0)` no lee nada. Negativo → IllegalArgumentException.
5. Comparación natural como `Comparable`; tipos mezclados → ClassCastException.
6. **`peek`** (ReferencePipeline.peek): ejecuta su Consumer y pasa el **mismo** elemento. Es perezoso: sin
   terminal no se ejecuta, y con `limit` solo ve los elementos que llegan a leerse.
7. **`forEach`** (ForEachOps): terminal `void`; la traza termina con `result = []`.
   Los Consumers simulados devuelven el texto que imprimiría `println` (eventos `peek`/`consume`, ver `printedLines`).
8. **`reduce(identidad, op)`** (ReduceOps.makeRef con seed): `begin()` pone el acumulador a la identidad
   (evento `reduce-init`) y cada elemento llama a `op` → **n** llamadas. Stream vacío → la identidad.
9. **`reduce(op)`** sin identidad (ReduceOps.makeRef(operator)): el **primer** elemento pasa a ser el acumulador
   **sin llamar a op** (`reduce-first`) → **n − 1** llamadas. Devuelve `Optional`; vacío → `Optional.empty`.
   En el simulador se llama `reduceOptional` porque TS no distingue bien las sobrecargas.
   Resultado en `trace.reduction` (y en el evento `end`); `formatReduction` lo muestra como Java (`Optional[10]`).
10. Streams vacíos tipados: `SimStream.empty()` → `Stream.<Integer>empty()`. `Stream.of()` sin argumentos
    infiere `Object` en Java y `reduce(Integer::sum)` no compilaría.

Si se añade una operación, documentar aquí su equivalente en el JDK y testear el orden exacto de eventos.

## Convenciones

- Código e identificadores en **inglés**; textos de la interfaz, comentarios y docs en **español**.
- Componentes React en `PascalCase.tsx`, una responsabilidad por archivo.
- Estilos: usar los tokens (`var(--…)`) de `global.css`; nada de colores sueltos.

## Accesibilidad y responsive (obligatorio)

- Controles con `<button>` reales, `aria-label` en los que solo tienen icono, objetivos táctiles ≥ 44px.
- La información nunca depende solo del color (texto "✓ pasa" / "✗ descartado", tachado, bordes discontinuos).
- Narración en región `aria-live` (desactivada mientras se reproduce para no saturar el lector de pantalla).
- `prefers-reduced-motion` desactiva animaciones (`--anim: 0ms`).
- Contraste WCAG AA. Probar en ~390px de ancho sin scroll horizontal de página.

## Hoja de ruta

- [x] **Fase 1:** proyecto base, motor (filter/map/peek/sorted/limit/toList/forEach/reduce) con tests, visor de `filter → map → toList`, despliegue.
- [x] **Lambdas:** de clase anónima a lambda, sintaxis, test "¿compila?", effectively final, referencias a método.
- [ ] **Fase 2:** Inicio completo: qué es un stream → **fábrica** animada (siguiente tarea acordada).
  Reglas: reutilizar la traza del motor (otra forma de pintar los mismos eventos); UNA sola pieza en la
  cinta a la vez (salvo el almacén de `sorted`); máquinas apagadas hasta que se pulsa la operación terminal
  (pereza); `limit` como contador que apaga la cinta; terminal como caja (`toList`) u operario (`forEach`).
- [x] **Fase 3:** Interfaces funcionales con animación entrada → salida.
  - [x] Supplier (+ orElse vs orElseGet)
  - [x] Consumer (+ peek/forEach en el motor, mala práctica forEach → lista)
  - [x] Predicate (+ and/or con cortocircuito, filter en PipelinePlayer, Predicate.not)
  - [x] Function (+ andThen vs compose, map en PipelinePlayer, UnaryOperator/BiFunction/ToIntFunction)
  - [x] BinaryOperator (+ reduce con/sin identidad en el motor, asociatividad, identidad neutra)
- [x] **Fase 4:** Sección Operaciones: una página por operación (filter, map, peek, sorted, limit, toList,
  forEach, reduce) con el visor y varios ejemplos; consola en el visor para peek/forEach.
  Para añadir una operación: ejemplo(s) en `data/streamExamples.ts`, entrada en `data/operations.ts` y test en
  `data/streamExamples.test.ts`.
- [ ] **Fase 5:** Playground para encadenar operaciones predefinidas.
- [ ] Ajustar estilo a las imágenes de `referencias/` (aún no aportadas). Inspiración: protocol-explorer-alpha.vercel.app (no copiar).
