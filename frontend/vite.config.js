import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Todo lo que empiece con /api va al backend (sin el /api).
    // Así el navegador ve un solo origen y no hace falta configurar CORS.
    // Si el backend corre en otro puerto: BACKEND_URL=http://localhost:8011 npm run dev
    proxy: {
      '/api': {
        target: process.env.BACKEND_URL ?? 'http://localhost:8010',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
