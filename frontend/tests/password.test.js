import { describe, expect, it } from 'vitest'

import { LARGO_MINIMO_PASSWORD, REGLAS_PASSWORD, cumpleReglas, errorPasswordNueva } from '../src/services/password.js'

// Mismos casos que backend/tests/test_seguridad.py, para que las dos listas no se separen
describe('reglas de contraseña (HU-14)', () => {
  it('acepta una contraseña que cumple todo', () => {
    expect(cumpleReglas('Segura.2026')).toBe(true)
  })

  it.each([
    ['Ab.1', 'Al menos 8 caracteres'],
    ['segura.2026', 'Una mayúscula'],
    ['SEGURA.2026', 'Una minúscula'],
    ['Segura.abcd', 'Un número'],
    ['Segura2026', 'Un carácter especial (por ejemplo ! . _ -)'],
    ['Segura 2026', 'Un carácter especial (por ejemplo ! . _ -)'],
  ])('%s no cumple "%s"', (password, regla) => {
    const fallan = REGLAS_PASSWORD.filter((r) => !r.cumple(password)).map((r) => r.texto)
    expect(fallan).toEqual([regla])
    expect(cumpleReglas(password)).toBe(false)
  })
})

describe('contraseña nueva', () => {
  it('el texto de la regla de largo sale de la constante', () => {
    expect(REGLAS_PASSWORD[0].texto).toBe(`Al menos ${LARGO_MINIMO_PASSWORD} caracteres`)
    expect(cumpleReglas('Ab.1'.padEnd(LARGO_MINIMO_PASSWORD, 'x'))).toBe(true)
  })

  it('informa si no cumple las reglas o si no coincide', () => {
    expect(errorPasswordNueva('corta', 'corta')).toBe('La contraseña no cumple los requisitos.')
    expect(errorPasswordNueva('Segura.2026', 'Otra.2026')).toBe('Las contraseñas no coinciden.')
    expect(errorPasswordNueva('Segura.2026', 'Segura.2026')).toBeNull()
  })
})
