import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 4800, strictPort: true, host: true },
  build: {
    chunkSizeWarningLimit: 1700,
    rollupOptions: {
      output: {
        manualChunks: { phaser: ['phaser'] },
      },
    },
  },
});
