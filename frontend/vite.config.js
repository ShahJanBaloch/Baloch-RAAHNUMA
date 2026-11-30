// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // port: 5173,
    port: 5101,
    strictPort: false,
    proxy: {
      // Set VITE_USE_MOCK=false to use the Express backend during `npm run dev`.
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
});
