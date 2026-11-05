import { describe, expect, it } from 'vitest'

import {
  HORA_APERTURA,
  HORA_CIERRE,
  HORARIOS,
  MINUTOS_BLOQUE,
  HORARIOS_FIN,
  HORARIOS_INICIO,
  fechaCorta,
  fechaISO,
  horaLegible,
  horaActual,
  horaCorta,
} from '../src/services/horarios.js'

describe('horarios', () => {
  it('van de 8:00 a 23:00 cada 30 minutos', () => {
    expect(HORARIOS[0]).toBe('08:00')
    expect(HORARIOS[1]).toBe('08:30')
    expect(HORARIOS.at(-1)).toBe('23:00')
    expect(HORARIOS).toHaveLength(31)
  })

  it('salen de las constantes de apertura, cierre y bloque', () => {
    expect(HORARIOS[0]).toBe(`${String(HORA_APERTURA).padStart(2, '0')}:00`)
    expect(HORARIOS.at(-1)).toBe(`${HORA_CIERRE}:00`)
    expect(HORARIOS[1]).toBe(`${String(HORA_APERTURA).padStart(2, '0')}:${MINUTOS_BLOQUE}`)
  })

  it('"desde" no ofrece 23:00 y "hasta" no ofrece 8:00', () => {
    expect(HORARIOS_INICIO.at(-1)).toBe('22:30')
    expect(HORARIOS_FIN[0]).toBe('08:30')
  })

  it('formatea fechas y horas', () => {
    expect(fechaISO(new Date(2026, 10, 3, 15, 5))).toBe('2026-11-03')
    expect(horaActual(new Date(2026, 10, 3, 9, 5))).toBe('09:05')
    expect(fechaCorta('2026-11-03')).toBe('mar 3/11')
    expect(horaCorta('08:30')).toBe('8:30')
    expect(horaCorta('10:00')).toBe('10:00')
    expect(horaLegible('08:00:00')).toBe('8:00')
    expect(horaLegible('14:30:00')).toBe('14:30')
  })
})
