// Se corre antes de cada archivo de tests
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  // La sesión guardada de un test no tiene que pasar al siguiente
  localStorage.clear()
})
