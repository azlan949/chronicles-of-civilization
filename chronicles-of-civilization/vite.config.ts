
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true'
    ? '/chronicles-of-civilization/'
    : '/',

  plugins: [react()],

  optimizeDeps: {
    exclude: ['maplibre-gl'],
  },

  server: {
    port: 5173,
    host: true,
  },
});
