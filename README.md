# Java Stream Explorer

Web interactiva para entender el API Stream de Java viendo, paso a paso, cómo viaja cada elemento por el pipeline.

🔗 https://luquegabriel01.github.io/java-stream-explorer/

## Desarrollo

Requisitos: Node 22.

```sh
npm install
npm run dev     # http://localhost:4321/java-stream-explorer/
npm test
npm run build
```

## Cómo funciona

No se ejecuta Java. Un motor en TypeScript (`src/engine`) imita la cadena de `Sink` de `java.util.stream`
y genera una traza de eventos (evaluación perezosa, elemento a elemento, `sorted` con estado, `limit` con cortocircuito).
Los componentes React solo reproducen esa traza.

## Despliegue

Cada push a `main` ejecuta los tests y publica en GitHub Pages (`.github/workflows/deploy.yml`).
La primera vez: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
