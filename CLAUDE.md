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
npm run build      # astro check (tipos) + astro build → dist/
npm run preview    # sirve dist/
```

Antes de dar algo por terminado: `npm test` y `npm run build` sin errores ni warnings.

## Arquitectura

```
src/
  engine/        Motor de simulación. TS puro: PROHIBIDO importar React, DOM o Astro aquí.
    types.ts       Modelo: Item, IntermediateOp, PipelineDefinition, TraceEvent, Trace
    simulate.ts    Cadena de Sinks (begin/accept/end/cancellationRequested) → traza de eventos
    stream.ts      SimStream: API fluida e inmutable tipo java.util.stream.Stream
    snapshot.ts    snapshotAt(trace, step): estado visual derivado de forma pura
    javaCode.ts    Código Java mostrado y qué línea resaltar
    describe.ts    Narración en español de cada evento
    functional/    Simulación de interfaces funcionales (una por archivo)
      supplier.ts          Ejemplos de Supplier como funciones de paso puras: calls(n) → salidas
      optionalFallback.ts  orElse vs orElseGet (evaluación de argumentos en Java)
    *.test.ts      Tests
  examples/      Pipelines predefinidos (contienen lambdas)
  data/          Datos estáticos (catálogo de lecciones de interfaces funcionales)
  components/    Componentes React (solo presentación)
    pipeline/      Visor paso a paso (PipelinePlayer + usePlayer)
    functional/    FunctionalMachine (entra → caja → sale, REUTILIZABLE para todas las interfaces)
                   + una isla por lección (SupplierPlayground, OptionalFallbackDemo)
  layouts/       BaseLayout.astro (cabecera, nav, skip link, pie)
  pages/         Rutas Astro
    interfaces-funcionales/  index + una página por interfaz (supplier.astro)
  styles/        Tokens de diseño globales
```

Flujo: `SimStream...toList()` → `Trace` (lista inmutable de eventos) → la UI solo mueve un índice `step`
y pinta `snapshotAt(trace, step)`. Reproducir, pausar y retroceder no recalculan nada.

### Reglas importantes

- **La lógica va en `src/engine`, nunca en componentes.** Toda regla de comportamiento nueva lleva su test.
- **Las islas React no pueden recibir funciones por props** (Astro serializa las props a JSON). Los pipelines
  con lambdas se definen en `src/examples/` y la página pasa solo un `exampleId`.
- **Rutas con `base`.** El sitio vive en `/java-stream-explorer/`. Usa `import.meta.env.BASE_URL` para
  enlaces y recursos; nunca rutas absolutas tipo `/favicon.svg`.
- En `.astro`, si una línea de texto termina en palabra y la siguiente empieza por una etiqueta inline
  (`<code>`, `<strong>`, `<em>`, `<a>`), Astro se come el espacio: termina la línea con `{' '}`. Ha pasado ya
  varias veces; revisa las capturas.

### Lecciones de interfaces funcionales

Patrón a seguir para Consumer, Predicate, Function y BinaryOperator (ver Supplier como referencia):

1. Motor en `src/engine/functional/<interfaz>.ts`: ejemplos deterministas con lambda en texto Java + función
   pura que simula el comportamiento. Tests en `*.test.ts`.
2. Visual con `FunctionalMachine` (pasar `inputs` y `output`; `output={null}` = `void`).
3. Página `src/pages/interfaces-funcionales/<slug>.astro`: firma, animación, por qué existe, dónde se usa con streams.
4. Marcar `available: true` en `src/data/functionalInterfaces.ts`.

## Fidelidad a Java (no romper)

El motor replica el modelo de `java.util.stream` (AbstractPipeline / Sink):

1. **Pereza:** las operaciones intermedias no ejecutan nada; todo empieza en la terminal (evento `begin`).
2. **Elemento a elemento:** la fuente empuja cada elemento por toda la cadena antes de leer el siguiente.
3. **`sorted` con estado:** acumula todo en `accept`, ordena (de forma estable) en `end` y entonces emite.
   Su `cancellationRequested()` devuelve siempre `false`: `sorted().limit(n)` lee **toda** la fuente.
4. **`limit` con cortocircuito:** `cancellationRequested()` es true al llegar a 0; la fuente lo comprueba
   **antes** de cada lectura (como `forEachWithCancel`). `limit(0)` no lee nada. Negativo → IllegalArgumentException.
5. Comparación natural como `Comparable`; tipos mezclados → ClassCastException.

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

- [x] **Fase 1:** proyecto base, motor (filter/map/sorted/limit/toList) con tests, visor de `filter → map → toList`, despliegue.
- [ ] **Fase 2:** Inicio completo: qué es un stream.
- [ ] **Fase 3:** Interfaces funcionales con animación entrada → salida.
  - [x] Supplier (+ orElse vs orElseGet)
  - [ ] Consumer · [ ] Predicate · [ ] Function · [ ] BinaryOperator
- [ ] **Fase 4:** Visor de pipeline con más ejemplos (sorted, limit, cortocircuito).
- [ ] **Fase 5:** Playground para encadenar operaciones predefinidas.
- [ ] Ajustar estilo a las imágenes de `referencias/` (aún no aportadas). Inspiración: protocol-explorer-alpha.vercel.app (no copiar).
