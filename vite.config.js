import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'client',
  plugins: [react(), tailwindcss()],
  // The development server may only read these folders
  server: { fs: { allow: ['.', '../shared', '../node_modules'] } },
  build: { outDir: '../dist', emptyOutDir: true },
});
