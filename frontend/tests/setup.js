// Se corre antes de cada archivo de tests
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  // La sesión y la última búsqueda de un test no tienen que pasar al siguiente
  localStorage.clear()
  sessionStorage.clear()
})
