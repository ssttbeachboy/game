import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Served from https://ssttbeachboy.github.io/game/election/
export default defineConfig({
  base: '/game/election/',
  build: {
    outDir: resolve(__dirname, '../election'),
    // data/ is written by the fetch workflow and must survive rebuilds.
    emptyOutDir: false,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        demo: resolve(__dirname, 'demo.html'),
      },
    },
  },
  test: { environment: 'node' },
} as any);
