import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
  // Firebase SDK alone is ~800 kB; one bundle is fine for an internal admin tool.
  build: { chunkSizeWarningLimit: 1200 },
});
