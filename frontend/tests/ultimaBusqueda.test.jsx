import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  borrarUltimaBusqueda,
  guardarUltimaBusqueda,
  leerUltimaBusqueda,
} from '../src/services/ultimaBusqueda.js'
import { DOCENTE, conSesion, mockApi, mostrar, parametrosDe } from './helpers.jsx'

const AULA_101 = {
  id: 1,
  nombre: 'Aula 101',
  tipo: 'aula',
  capacidad: 40,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [{ id: 2, nombre: 'Proyector' }],
}
const CON_FILTROS = 'fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00&capacidad_min=30&sede_id=3&equipamiento=2'

function backend() {
  return mockApi({
    ...conSesion(),
    'GET /sedes': { json: [{ id: 3, nombre: 'Paseo Colón' }] },
    'GET /equipamiento': { json: [{ id: 1, nombre: 'PCs' }, { id: 2, nombre: 'Proyector' }] },
    'GET /espacios/disponibles': { json: [AULA_101] },
    'GET /espacios/1': { json: AULA_101 },
  })
}

// "Hoy" es el lunes 2/11/2026 a las 9:00
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 2, 9, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('última búsqueda', () => {
  it('al ir a reservar y volver, la búsqueda sigue con todos los filtros', async () => {
    const fetchFalso = backend()
    mostrar(`/buscar?${CON_FILTROS}`, { token: DOCENTE.token })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('link', { name: 'Reservar' }))
    await user.click(await screen.findByRole('link', { name: /Volver a los resultados/ }))

    expect(await screen.findByText('1 espacio libre')).toBeInTheDocument()
    expect(screen.getByLabelText('Capacidad mínima')).toHaveValue(30)
    const params = parametrosDe(fetchFalso, '/espacios/disponibles')
    expect(params.get('sede_id')).toBe('3')
    expect(params.getAll('equipamiento')).toEqual(['2'])
  })

  it('al entrar a /buscar sin parámetros (desde la barra) recupera la última búsqueda', async () => {
    guardarUltimaBusqueda(CON_FILTROS)
    const fetchFalso = backend()

    mostrar('/buscar', { token: DOCENTE.token })

    expect(await screen.findByText('1 espacio libre')).toBeInTheDocument()
    expect(screen.getByLabelText('Fecha *')).toHaveValue('2026-11-03')
    expect(parametrosDe(fetchFalso, '/espacios/disponibles').get('capacidad_min')).toBe('30')
  })

  it('si la fecha guardada ya pasó, conserva los filtros y pide una fecha nueva', async () => {
    guardarUltimaBusqueda('fecha=2026-10-30&hora_inicio=10%3A00&hora_fin=12%3A00&capacidad_min=30')
    const fetchFalso = backend()

    mostrar('/buscar', { token: DOCENTE.token })
    await screen.findByRole('heading', { name: 'Buscar aulas' })

    expect(screen.getByLabelText('Fecha *')).toHaveValue('')
    expect(screen.getByLabelText('Capacidad mínima')).toHaveValue(30)
    expect(parametrosDe(fetchFalso, '/espacios/disponibles')).toBeUndefined()
  })

  it('si el horario guardado de hoy ya pasó, también pide fecha y horario nuevos', async () => {
    guardarUltimaBusqueda('fecha=2026-11-02&hora_inicio=08%3A00&hora_fin=10%3A00')
    const fetchFalso = backend()

    mostrar('/buscar', { token: DOCENTE.token })
    await screen.findByRole('heading', { name: 'Buscar aulas' })

    expect(screen.getByLabelText('Desde *')).toHaveValue('')
    expect(parametrosDe(fetchFalso, '/espacios/disponibles')).toBeUndefined()
  })

  it('cerrar sesión borra la última búsqueda', async () => {
    guardarUltimaBusqueda(CON_FILTROS)
    backend()
    mostrar('/buscar', { token: DOCENTE.token })
    const user = userEvent.setup()

    // Toca "Salir" mientras la búsqueda recuperada todavía está en curso: al terminar,
    // esa búsqueda no tiene que volver a guardarse (pasaba antes del arreglo)
    await user.click(await screen.findByRole('button', { name: 'Salir' }))
    await screen.findByRole('heading', { name: 'Iniciar sesión' })

    expect(leerUltimaBusqueda()).toBeNull()
  })

  it('si el navegador bloquea sessionStorage, la búsqueda funciona igual', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => { throw new Error('bloqueado') },
      setItem: () => { throw new Error('bloqueado') },
      removeItem: () => { throw new Error('bloqueado') },
    })

    expect(() => guardarUltimaBusqueda('fecha=2026-11-03')).not.toThrow()
    expect(leerUltimaBusqueda()).toBeNull()
    expect(() => borrarUltimaBusqueda()).not.toThrow()
  })
})

describe('filtros inválidos (HU-04)', () => {
  it('una capacidad que no es mayor a 0 marca el campo, abre los filtros y no busca', async () => {
    const fetchFalso = backend()
    mostrar('/buscar', { token: DOCENTE.token })
    await screen.findByRole('heading', { name: 'Buscar aulas' })
    const user = userEvent.setup()

    fireEvent.change(screen.getByLabelText('Fecha *'), { target: { value: '2026-11-03' } })
    await user.selectOptions(screen.getByLabelText('Desde *'), '10:00')
    await user.selectOptions(screen.getByLabelText('Hasta *'), '12:00')
    await user.type(screen.getByLabelText('Capacidad mínima'), '0')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(screen.getByText('Tiene que ser un número mayor a 0.')).toBeInTheDocument()
    expect(screen.getByLabelText('Capacidad mínima')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: /Más filtros/ })).toHaveAttribute('aria-expanded', 'true')
    expect(parametrosDe(fetchFalso, '/espacios/disponibles')).toBeUndefined()
  })

  it('sin filtros opcionales busca solo por fecha y horario', async () => {
    const fetchFalso = backend()
    mostrar('/buscar', { token: DOCENTE.token })
    await screen.findByRole('heading', { name: 'Buscar aulas' })
    const user = userEvent.setup()

    fireEvent.change(screen.getByLabelText('Fecha *'), { target: { value: '2026-11-03' } })
    await user.selectOptions(screen.getByLabelText('Desde *'), '10:00')
    await user.selectOptions(screen.getByLabelText('Hasta *'), '12:00')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    await screen.findByText('1 espacio libre')

    expect([...parametrosDe(fetchFalso, '/espacios/disponibles').keys()]).toEqual(['fecha', 'hora_inicio', 'hora_fin'])
  })

  it('los filtros inválidos de la URL se descartan y se busca sin ellos', async () => {
    const fetchFalso = backend()

    // Capacidad 0, sede y equipo que no son números, y un tipo que el docente no puede reservar
    mostrar(
      '/buscar?fecha=2026-11-03&hora_inicio=10:00&hora_fin=12:00&capacidad_min=0&sede_id=x&equipamiento=abc&equipamiento=2&tipo=sala_estudio',
      { token: DOCENTE.token },
    )

    expect(await screen.findByText('1 espacio libre')).toBeInTheDocument()
    const params = parametrosDe(fetchFalso, '/espacios/disponibles')
    expect(Object.fromEntries(params)).toEqual({
      fecha: '2026-11-03',
      hora_inicio: '10:00',
      hora_fin: '12:00',
      equipamiento: '2',
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
