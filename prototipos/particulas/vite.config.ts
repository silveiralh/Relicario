import { defineConfig } from 'vite';
// Protótipo isolado: não entra no build do jogo. `npx vite build -c prototipos/particulas/vite.config.ts`
export default defineConfig({ root: import.meta.dirname, base: './', build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 100_000_000 } });
