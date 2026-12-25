import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths so the build works inside itch.io's iframe folder.
  base: './',
  server: { port: 5173, strictPort: false },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
