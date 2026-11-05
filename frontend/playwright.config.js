// Revisión de las pantallas en un navegador real (S4-04), en celular y en PC.
// Necesita el backend en el 8010 y el frontend en el 5173 levantados: ver el README del frontend.
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/resultados',
  // Los tests reservan y cancelan sobre la misma base: de a uno, en orden
  workers: 1,
  fullyParallel: false,
  use: {
    baseURL: 'http://localhost:5173',
    screenshot: 'only-on-failure',
    // Con NAVEGADOR=/ruta/al/navegador se usa uno ya instalado (Chrome, Brave, Chromium)
    // en vez del que descarga `npx playwright install chromium`
    launchOptions: process.env.NAVEGADOR ? { executablePath: process.env.NAVEGADOR } : {},
  },
  projects: [
    { name: 'celular', use: { ...devices['Pixel 5'], viewport: { width: 360, height: 780 } } },
    { name: 'pc', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
})
