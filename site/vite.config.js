import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // relative base so the build works at any path (GitHub Pages serves it under /<repo>/)
  base: './',
  plugins: [react()],
  server: { port: 4477 },
});
