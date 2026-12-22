# CLAUDE.md

Web estática educativa que explica el API Stream de Java de forma visual e interactiva.
Se publica en GitHub Pages: https://luquegabriel01.github.io/java-stream/
Repositorio: `LuqueGabriel01/java-stream`. El `base` de `astro.config.mjs` debe coincidir con el nombre del
repositorio; si se renombra el repo, hay que cambiarlo también.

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
npm run dev        # servidor local → http://localhost:4321/java-stream/
npm test           # tests del motor (vitest run)
npm run test:watch
npm run build      # astro check (tipos) + astro build → dist/ + postbuild (check-spacing)
npm run preview    # sirve dist/
npm run verify:java  # compila con javac (JDK 17+) el código Java de la lección de lambdas
# npm test incluye jvm.test.ts: si hay JDK, compara el simulador con la JVM real (en CI es obligatorio)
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

El código está organizado **por área y, dentro, una carpeta por tema** con todo lo suyo (código, test y estilos).
Las carpetas tienen el **mismo nombre en cada capa**: `engine/functional/predicate/` ↔ `components/functional/predicate/`.
Imports entre carpetas con el alias **`@/` = `src/`**; dentro de la misma carpeta, `./`.

```
src/
  engine/                       TS puro: PROHIBIDO importar React, DOM o Astro aquí
    stream/
      index.ts                  API pública del motor: el resto de la web importa de '@/engine/stream'
      simulation/               Cómo se ejecuta un stream
        types.ts                  Modelo: operaciones, TraceEvent, Trace, Reduction
        stream.ts                 SimStream: API fluida (filter, map, flatMap, peek, sorted, limit, toList, forEach, reduce, collect)
        tests/                    … y flatMap (orden, vacío, cortocircuito de Java 10+)
        simulate.ts               Cadena de Sinks → traza de eventos (aquí vive la fidelidad a Java)
        collectSink.ts            Sink de collect(Collector): groupingBy, partitioningBy, joining, toMap
        tests/                    basics, stateful (sorted/limit), consumers (peek/forEach), reduce, collect + testUtils
      collectors/               Collectors simulados
        collectors.ts             Collectors.groupingBy/partitioningBy/joining/toMap + toString de Java
        javaHashMap.ts            Orden de iteración EXACTO de java.util.HashMap (hashCode, resize, cabeza/cola)
        collectors.jvm.test.ts    Diferencial vs la JVM: cientos de conjuntos de claves
      presentation/             Qué se muestra de una traza
        snapshot.ts               Estado visual en el paso N
        javaCode.ts               Código Java mostrado y línea a resaltar (acepta el tipo de elemento real)
        describe.ts               Narración en español de cada evento
      playground/               Taller "Construye tu stream"
        blocks.ts                 Catálogo de fuentes y piezas (lambda en Java + simulación + tipos)
        compose.ts                Reglas: terminal al final, tipos que encajan, máx. intermedias; run()
        jvm.test.ts               Diferencial vs la JVM real: todas las combinaciones (≤ 2 intermedias) + TRICKY
    functional/
      supplier/                 supplier.ts (+ optionalFallback.ts: orElse vs orElseGet)
      consumer/  predicate/  function/  binaryOperator/       <interfaz>.ts + <interfaz>.test.ts
      comparator/               comparator.ts (valores EXACTOS de Java: String.compareTo da la diferencia de
                                caracteres) + comparator.jvm.test.ts (contra la JVM)
    lambda/                     Un archivo por sección de la lección (verificados con javac)
      desugar.ts                  Clase anónima → lambda paso a paso
      forms.ts                    Formas válidas (sección "Anatomía")
      quiz.ts                     Test "¿compila?"
      capture.ts                  Variables capturadas (effectively final)
      methodRefs.ts               Referencias a método
  data/                         Contenido: catálogos de lecciones, operaciones y ejemplos del visor
                                (streamExamples.jvm.test.ts: los ejemplos se ejecutan en la JVM)
  engine/testing/               Solo tests: runCases (compila y ejecuta Java), streamCase (traza → caso Java)
  components/
    common/                     InlineCode.tsx (islas), RichText.astro (páginas), LessonPager.astro,
                                Stable.tsx (zona de tamaño fijo: reserva el alto del estado más grande)
    stream/
      player/                   PipelinePlayer.tsx: isla por exampleId + PipelineView (visor de una traza);
                                piezas: CodePanel, StageLanes, usePlayer
      examples/                 PipelineExamples.tsx (visor con selector de ejemplos)
      playground/               StreamPlayground.tsx (taller; usa PipelineView) → pages/construye.astro
    functional/
      shared/                   FunctionalMachine (entra → caja → sale) + shared.module.css
      supplier/                 SupplierPlayground + OptionalFallbackDemo
      consumer/                 ConsumerPlayground + ConsumerStreamDemo (Consumer.module.css común a los dos)
      predicate/  function/  binaryOperator/  comparator/      <Interfaz>Playground.tsx + .module.css
    lambda/                     LambdaDesugar, LambdaQuiz, CaptureDemo, MethodRefCards + shared.module.css
  layouts/                      BaseLayout.astro, LessonLayout.astro
  pages/                        Rutas (no se pueden mover: la ruta sale de la carpeta)
  styles/                       global.css (tokens), lesson.css
scripts/                        check-spacing.mjs (postbuild), verify-java.mjs (npm run verify:java)
```

| Quiero tocar… | Dónde |
|---|---|
| Cómo se comporta una operación de stream | `engine/stream/simulation/simulate.ts` (+ `tests/`) |
| Un Collector (groupingBy, toMap…) | `engine/stream/collectors/collectors.ts` + `simulation/collectSink.ts` |
| Página con apartados (como `collect`) | `sections` en `data/operations.ts` (cada apartado lleva su visor) |
| Añadir una operación a la API `SimStream` | `engine/stream/simulation/stream.ts` y `types.ts` |
| Lo que se ve en cada paso del visor | `engine/stream/presentation/snapshot.ts` + `components/stream/player/StageLanes.tsx` |
| Código Java / narración del visor | `engine/stream/presentation/javaCode.ts`, `describe.ts` + `components/stream/player/CodePanel.tsx` |
| Controles del visor (play, velocidad, consola) | `components/stream/player/PipelinePlayer.tsx`, `usePlayer.ts` |
| Un ejemplo del visor | `data/streamExamples.ts` (+ `.test.ts`) |
| Una pieza o fuente del taller "Construye" | `engine/stream/playground/blocks.ts` (jvm.test.ts la valida sola) |
| Reglas del taller (terminal, tipos) | `engine/stream/playground/compose.ts` + `components/stream/playground/` |
| Página de una operación (filter, map…) | `data/operations.ts` → `pages/operaciones/[slug].astro` |
| Lección de una interfaz funcional | `engine/functional/<interfaz>/`, `components/functional/<interfaz>/`, `pages/interfaces-funcionales/<slug>.astro` |
| Máquina entra → caja → sale | `components/functional/shared/FunctionalMachine.tsx` |
| Una sección de la lección de lambdas | `engine/lambda/<sección>.ts` + `components/lambda/` + `pages/lambdas.astro` |
| Esqueleto de lección (migas, paginador) | `layouts/LessonLayout.astro`, `components/common/LessonPager.astro` |
| Cabecera, menú, pie | `layouts/BaseLayout.astro` |
| Colores, espaciado, tipografía | `styles/global.css` (tokens) |

**Estilos:** cada componente tiene su CSS Module al lado (`X.tsx` ↔ `X.module.css`); lo común de un área va en
su `shared.module.css`. En el componente: `import ui from '…/shared.module.css'` (común) e
`import styles from './X.module.css'` (propio). Los `@keyframes` son locales a cada módulo: si un módulo
usa una animación, debe definirla él.

**Tests:** al lado del código (`*.test.ts`), salvo los de la simulación, que por ser muchos van en
`engine/stream/simulation/tests/`.

Flujo: `SimStream...toList()` → `Trace` (lista inmutable de eventos) → la UI solo mueve un índice `step`
y pinta `snapshotAt(trace, step)`. Reproducir, pausar y retroceder no recalculan nada.

### Dónde va algo nuevo

- Lógica o simulación → `engine/<área>/<tema>/` con su `*.test.ts`. Nunca en un componente.
- Componente de un tema → `components/<área>/<tema>/` (mismo nombre de carpeta que en `engine`).
- Texto/datos de una página que se repite (operaciones, catálogos, ejemplos) → `data/`.
- Componente usado por varias áreas → `components/common/`; por varios temas de un área → `<área>/shared/`.
- Si un archivo pasa de ~250 líneas o mezcla temas, divídelo por tema (como `engine/lambda/`).
- Si una carpeta pasa de ~8 archivos, agrúpalos en subcarpetas por tema.

### Reglas importantes

- **La lógica va en `src/engine`, nunca en componentes.** Toda regla de comportamiento nueva lleva su test.
- **Las islas React no pueden recibir funciones por props** (Astro serializa las props a JSON). Los pipelines
  con lambdas se definen en `src/data/streamExamples.ts` y la página pasa solo un `exampleId`.
- **Rutas con `base`.** El sitio vive en `/java-stream/`. Usa `import.meta.env.BASE_URL` para
  enlaces y recursos; nunca rutas absolutas tipo `/favicon.svg`.
- En `.astro`, si una línea de texto termina en palabra y la siguiente empieza por una etiqueta inline
  (`<code>`, `<strong>`, `<em>`, `<a>`), Astro se come el espacio: termina la línea con `{' '}`. También tras
  puntuación (`Consumer.` + `<code>`). El build falla si ocurre (`check-spacing`).
- Las islas React importan su lógica del motor; si un ejemplo de stream es fijo, se puede construir con
  `SimStream` a nivel de módulo dentro de la isla (ver `components/functional/consumer/ConsumerStreamDemo.tsx`).

### Lecciones de interfaces funcionales

Patrón seguido por las seis lecciones (úsalo si se añaden más interfaces, p. ej. BiFunction o UnaryOperator):

1. Motor en `src/engine/functional/<interfaz>/<interfaz>.ts`: ejemplos deterministas con lambda en texto Java +
   función pura que simula el comportamiento. Test al lado.
2. Isla en `src/components/functional/<interfaz>/<Interfaz>Playground.tsx` (+ `.module.css`), usando
   `shared/FunctionalMachine` (pasar `inputs` y `output`; `output={null}` = `void`, con `voidText`;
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
11. **`flatMap`** (ReferencePipeline.flatMap, **Java 10+**, JDK-8075939): cada elemento produce un stream interno
    (evento `flatMap`) cuyos elementos se entregan uno a uno (`flat-emit`). Si su `cancellationRequested()` ya
    fue llamado (hay cortocircuito aguas abajo), comprueba la cancelación antes de cada elemento interno y corta
    (`cancel` en su etapa); si no, entrega todo. En Java 8/9 no cortaba: no simular ese comportamiento.
    Los elementos nuevos reciben ids únicos (`newId`).
12. **`collect(Collector)`** (ReduceOps.makeRef(collector)): `begin()` llama al supplier (`collector-init`), cada
    elemento al accumulator (`collector-accept`, con el estado del contenedor) y, si hay finisher visible
    (`joining`: StringJoiner → String, añade prefijo/sufijo aunque esté vacío), `collector-finish`. Contenedores
    del JDK 17: `groupingBy` = HashMap + `computeIfAbsent`; `partitioningBy` = Partition con `false` y `true`
    siempre (en ese orden); `joining` solo con `Stream<String>`; `toMap` = HashMap + `putIfAbsent` (clave repetida →
    `IllegalStateException: Duplicate key K (attempted merging values A and B)`) o `merge` si hay función de merge.
13. **Orden de `HashMap`** (`collectors/javaHashMap.ts`): `hashCode` de Integer/String/Boolean, spread
    `h ^ (h >>> 16)`, tabla de 16 que se duplica al pasar del 75 %. `putIfAbsent` inserta al FINAL de la cubeta y
    redimensiona después; `computeIfAbsent` y `merge` insertan al PRINCIPIO y redimensionan en la llamada siguiente.
    Por eso `Stream.of(1, 17)` da `{17=[17], 1=[1]}` con groupingBy y `{1=1, 17=17}` con toMap. Treeify no se simula.
14. **Excepciones de Java**: el sink emite `throw` y lanza `StreamAborted`; la traza acaba ahí (sin `end`),
    con `trace.exception` = lo que imprime `System.out.println(e)`. Lo pendiente en la fuente ya no se lee.

Si se añade una operación, documentar aquí su equivalente en el JDK y testear el orden exacto de eventos.
**Y validarla contra la JVM**: añadir una pieza en `engine/stream/playground/blocks.ts` (entra en las
combinaciones de `jvm.test.ts`) y, si importa el orden con cortocircuito, una cadena en `TRICKY`. Los ejemplos
de `data/streamExamples.ts` también se ejecutan en la JVM (`streamExamples.jvm.test.ts`). Utilidades en
`engine/testing/` (`runCases`, `streamCase`).

## Convenciones

- Código e identificadores en **inglés**; textos de la interfaz, comentarios y docs en **español**.
- Componentes React en `PascalCase.tsx`, una responsabilidad por archivo.
- Estilos: usar los tokens (`var(--…)`) de `global.css`; nada de colores sueltos.

## Visores paso a paso: los controles no se mueven (obligatorio)

Al pulsar «Siguiente» el botón debe seguir **exactamente en el mismo sitio** (el autor lo pidió: si se mueve,
hay que perseguirlo con el ratón). Cualquier zona cuyo contenido cambie entre pasos (narración, carriles,
consola, código…) va dentro de `<Stable all={todosLosEstados} current={actual} render keyOf>`
(`components/common/Stable.tsx`), que reserva el alto de su estado más grande. Como la traza se calcula entera
de antemano, `all` son los estados de todos los pasos (ver `PipelinePlayer`: `allSnapshots`).

- Lo que va dentro de `render` no puede llevar `aria-live` ni `id` (se duplica en las copias invisibles):
  la región `aria-live` va aparte, como `sr-only`.
- Si el recuadro tiene fondo o borde, haz que ocupe el alto reservado (ver `.fill` en `LambdaDesugar.module.css`)
  para que el espacio libre quede dentro y no como un hueco debajo.
- Comprobado midiendo la posición del botón en todos los pasos de todos los ejemplos (1280 y 390 px):
  desplazamiento 0 px. Repite esa medición si cambias un visor.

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
  - [x] Comparator (+ comparing/thenComparing/reversed, sorted con Comparator, desbordamiento de a - b)
- [x] **flatMap**: motor (Java 10+), página en Operaciones y piezas del taller
- [x] **collect + Collectors** (groupingBy con toList/counting, partitioningBy, joining, toMap con/sin merge):
  motor, orden real de HashMap, excepción de clave repetida, página `/operaciones/collect/` con un visor por
  Collector y piezas del taller. Validado contra la JVM. Las piezas del taller declaran `resultType` (lo usa el
  código Java cuando la traza no basta para deducir el tipo, p. ej. un stream que se queda vacío).
- [x] **Fase 4:** Sección Operaciones: una página por operación (filter, map, peek, sorted, limit, toList,
  forEach, reduce) con el visor y varios ejemplos; consola en el visor para peek/forEach.
  Para añadir una operación: ejemplo(s) en `data/streamExamples.ts`, entrada en `data/operations.ts` y test en
  `data/streamExamples.test.ts`.
- [x] **Fase 5:** Taller "Construye tu stream" (`/construye/`): fuente + piezas intermedias + terminal; tras la
  terminal se desactiva todo; tipos como en Java. Validado contra la JVM real (370 combinaciones).
  Al añadir una pieza: debe funcionar con `SimStream` y su `code` debe ser Java válido — `jvm.test.ts` lo exige.
- [ ] Ajustar estilo a las imágenes de `referencias/` (aún no aportadas). Inspiración: protocol-explorer-alpha.vercel.app (no copiar).
