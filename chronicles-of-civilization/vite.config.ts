import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/seshat-api': {
        target: 'https://seshat-db.com',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/seshat-api/, '/api')
      }
    }
  }
});
