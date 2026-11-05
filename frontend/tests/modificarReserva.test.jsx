import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ADMIN, ALUMNO, DOCENTE, conSesion, mockApi, mostrar } from './helpers.jsx'

const AULA_101 = {
  id: 1,
  nombre: 'Aula 101',
  tipo: 'aula',
  capacidad: 40,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [],
}
const RESERVA = {
  id: 8,
  fecha: '2026-11-03',
  hora_inicio: '10:00:00',
  hora_fin: '12:00:00',
  motivo: 'Parcial',
  catedra: 'Ingeniería de Software 2',
  estado: 'confirmada',
  requiere_catedra: true,
  espacio: AULA_101,
  usuario: DOCENTE.usuario,
}

function backend({ sesion = DOCENTE, reserva = RESERVA, cambio } = {}) {
  return mockApi({
    ...conSesion(sesion),
    'GET /reservas': { json: [reserva] },
    [`GET /reservas/${reserva.id}`]: { json: reserva },
    [`PUT /reservas/${reserva.id}`]: cambio ?? ((cuerpo) => ({ json: { ...reserva, ...cuerpo } })),
  })
}

async function abrir(sesion = DOCENTE, id = RESERVA.id) {
  mostrar(`/mis-reservas/${id}/modificar`, { token: sesion.token })
  await screen.findByRole('heading', { name: 'Modificar reserva' })
  await screen.findByText(/Ahora:/)
  return userEvent.setup()
}

const guardar = (user) => user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
const enviado = (fetchFalso) => {
  const llamada = fetchFalso.mock.calls.find(([url, o]) => url === '/api/reservas/8' && o.method === 'PUT')
  return llamada && JSON.parse(llamada[1].body)
}

// "Hoy" es el lunes 2/11/2026 a las 9:00
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 2, 9, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('modificar una reserva (HU-11)', () => {
  it('desde mis reservas se llega a modificarla', async () => {
    backend()
    mostrar('/mis-reservas', { token: DOCENTE.token })
    const user = userEvent.setup()

    await user.click(within(await screen.findByRole('table')).getByRole('link', { name: /Modificar Aula 101/ }))

    expect(await screen.findByRole('heading', { name: 'Modificar reserva' })).toBeInTheDocument()
  })

  it('carga la reserva con sus datos actuales', async () => {
    backend()
    await abrir()

    expect(screen.getByText(/Ahora: Mar 3\/11, 10:00 a 12:00/)).toBeInTheDocument()
    expect(screen.getByLabelText('Fecha *')).toHaveValue('2026-11-03')
    expect(screen.getByLabelText('Desde *')).toHaveValue('10:00')
    expect(screen.getByLabelText('Hasta *')).toHaveValue('12:00')
    expect(screen.getByLabelText('Cátedra *')).toHaveValue('Ingeniería de Software 2')
    expect(screen.getByLabelText('Motivo *')).toHaveValue('Parcial')
  })

  it('guarda el horario y el motivo nuevos y muestra el resumen', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await user.selectOptions(screen.getByLabelText('Desde *'), '10:30')
    await user.selectOptions(screen.getByLabelText('Hasta *'), '12:30')
    await user.selectOptions(screen.getByLabelText('Motivo *'), 'Recuperatorio')
    await guardar(user)

    expect(await screen.findByText('Reserva modificada ✓')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Mar 3/11 · 10:30 a 12:30')
    expect(enviado(fetchFalso)).toEqual({
      fecha: '2026-11-03',
      hora_inicio: '10:30',
      hora_fin: '12:30',
      motivo: 'Recuperatorio',
      catedra: 'Ingeniería de Software 2',
    })
    expect(screen.getByRole('link', { name: 'Volver a mis reservas' })).toHaveAttribute('href', '/mis-reservas')
  })

  it('si choca con otra reserva, lo explica, marca los horarios y no la cambia', async () => {
    backend({
      cambio: { status: 409, json: { detail: 'El espacio Aula 101 ya está reservado de 13:00 a 15:00.' } },
    })
    const user = await abrir()

    await user.selectOptions(screen.getByLabelText('Desde *'), '12:00')
    await user.selectOptions(screen.getByLabelText('Hasta *'), '14:00')
    await guardar(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('de 13:00 a 15:00')
    expect(screen.getByLabelText('Desde *')).toHaveAttribute('aria-invalid', 'true')
    // Sigue en el formulario, con el horario de antes como referencia
    expect(screen.getByText(/Ahora: Mar 3\/11, 10:00 a 12:00/)).toBeInTheDocument()
  })

  it('valida antes de enviar', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await user.selectOptions(screen.getByLabelText('Hasta *'), '09:00')
    await user.clear(screen.getByLabelText('Cátedra *'))
    await guardar(user)

    expect(screen.getByText('Tiene que ser después de la hora de inicio.')).toBeInTheDocument()
    expect(screen.getByText('Indicá la cátedra.')).toBeInTheDocument()
    expect(enviado(fetchFalso)).toBeUndefined()
  })

  it('el alumno modifica su motivo libre, sin cátedra', async () => {
    const reserva = { ...RESERVA, motivo: 'Estudio', catedra: null, requiere_catedra: false, usuario: ALUMNO.usuario }
    const fetchFalso = backend({ sesion: ALUMNO, reserva })
    const user = await abrir(ALUMNO)

    expect(screen.queryByLabelText('Cátedra *')).not.toBeInTheDocument()
    await user.clear(screen.getByLabelText('Motivo *'))
    await user.type(screen.getByLabelText('Motivo *'), 'Final de Física')
    await guardar(user)

    await screen.findByText('Reserva modificada ✓')
    expect(enviado(fetchFalso).motivo).toBe('Final de Física')
    expect(enviado(fetchFalso)).not.toHaveProperty('catedra')
  })

  it('el admin que modifica la reserva de un docente sigue viendo la cátedra', async () => {
    backend({ sesion: ADMIN })
    await abrir(ADMIN)

    expect(screen.getByLabelText('Cátedra *')).toHaveValue('Ingeniería de Software 2')
  })

  it('si la reserva no se puede abrir, lo dice y ofrece volver', async () => {
    mockApi({ ...conSesion(), 'GET /reservas/99': { status: 403, json: { detail: 'Solo podés ver tus propias reservas.' } } })

    mostrar('/mis-reservas/99/modificar', { token: DOCENTE.token })

    expect(await screen.findByRole('alert')).toHaveTextContent('Solo podés ver tus propias reservas.')
    expect(screen.getByRole('link', { name: 'Volver a mis reservas' })).toHaveAttribute('href', '/mis-reservas')
  })
})

describe('errores que no son un choque', () => {
  it('muestra el motivo sin marcar los horarios', async () => {
    backend({ cambio: { status: 422, json: { detail: 'La fecha y el horario ya pasaron.' } } })
    const user = await abrir()

    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('La fecha y el horario ya pasaron.')
    expect(screen.getByLabelText('Desde *')).toHaveAttribute('aria-invalid', 'false')
  })
})
