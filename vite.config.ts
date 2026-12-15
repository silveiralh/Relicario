import { defineConfig } from 'vite';

// base relativa: funciona em qualquer endereço do GitHub Pages (https://silveiralh.github.io/Relicario/)
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
});
