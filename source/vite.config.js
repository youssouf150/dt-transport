import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({ base: './',
  // jsPDF propose des modules que nous n'utilisons pas : on les laisse dehors.
  resolve: { alias: Object.fromEntries(['html2canvas', 'canvg', 'dompurify'].map((m) => [m, new URL('./src/lib/vide.js', import.meta.url).pathname])) },
  test: { include: ['tests/*.test.js'], fileParallelism: false }, plugins: [react(), viteSingleFile()], build: { chunkSizeWarningLimit: 5000 } });
