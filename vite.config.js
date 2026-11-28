import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  build: {
    target: ['es2019', 'safari14'],
    assetsInlineLimit: 100000000,
  },
  test: {
    include: ['src/**/*.test.js'],
  },
});
