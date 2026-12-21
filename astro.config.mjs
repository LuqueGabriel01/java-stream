// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// GitHub Pages sirve el proyecto en https://<usuario>.github.io/<repo>/
// por eso `base` debe coincidir con el nombre del repositorio.
export default defineConfig({
  site: 'https://luquegabriel01.github.io',
  base: '/java-stream-explorer',
  integrations: [react()],
});
