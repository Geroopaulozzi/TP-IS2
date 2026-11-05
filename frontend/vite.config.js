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
  test: {
    // Simula el navegador para poder testear las pantallas
    environment: 'jsdom',
    // Solo los tests de tests/; los de e2e/ son de Playwright (npm run e2e)
    include: ['tests/**/*.test.{js,jsx}'],
    setupFiles: ['./tests/setup.js'],
    coverage: {
      enabled: true,
      provider: 'v8',
      include: ['src/**'],
      // main.jsx solo monta la app en el HTML
      exclude: ['src/main.jsx'],
      reporter: ['text', 'html'],
      // Requisito del equipo: si la cobertura baja del 80%, npm test falla
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})
