import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { diaSemanaPlural } from '../src/services/horarios.js'
import { ALUMNO, DOCENTE, conSesion, mockApi, mostrar } from './helpers.jsx'

const AULA_101 = {
  id: 1,
  nombre: 'Aula 101',
  tipo: 'aula',
  capacidad: 40,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [],
}
const SALA_A = { ...AULA_101, id: 7, nombre: 'Sala de estudio A', tipo: 'sala_estudio' }
const RUTA = '/reservar/1?fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00'

function reserva(id, fecha, extra = {}) {
  return {
    id,
    fecha,
    hora_inicio: '10:00:00',
    hora_fin: '12:00:00',
    motivo: 'Clase especial',
    catedra: 'Ingeniería de Software 2',
    estado: 'confirmada',
    serie_id: 'serie1',
    requiere_catedra: true,
    espacio: AULA_101,
    usuario: DOCENTE.usuario,
    ...extra,
  }
}
const SERIE = [reserva(1, '2026-11-03'), reserva(2, '2026-11-10'), reserva(3, '2026-11-17')]

// "Hoy" es el lunes 2/11/2026 a las 9:00
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 2, 9, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('pedir una reserva periódica (HU-12)', () => {
  async function abrir(rutas = {}, sesion = DOCENTE, ruta = RUTA) {
    const fetchFalso = mockApi({
      ...conSesion(sesion),
      'GET /espacios/1': { json: AULA_101 },
      'GET /espacios/7': { json: SALA_A },
      ...rutas,
    })
    mostrar(ruta, { token: sesion.token })
    await screen.findByText(/Aula 101|Sala de estudio A/)
    return { fetchFalso, user: userEvent.setup() }
  }

  async function completar(user, hasta = '2026-11-17') {
    await user.type(screen.getByLabelText('Cátedra *'), 'Ingeniería de Software 2')
    await user.selectOptions(screen.getByLabelText('Motivo *'), 'Clase especial')
    await user.click(screen.getByLabelText(/Repetir todas las semanas/))
    if (hasta) fireEvent.change(screen.getByLabelText('Repetir hasta *'), { target: { value: hasta } })
  }

  const confirmar = (user) => user.click(screen.getByRole('button', { name: 'Confirmar reserva' }))

  it('el docente puede repetirla todas las semanas, y ve qué día', async () => {
    await abrir()

    expect(screen.getByLabelText('Repetir todas las semanas (todos los martes)')).not.toBeChecked()
    expect(screen.queryByLabelText('Repetir hasta *')).not.toBeInTheDocument()
  })

  it('crea la serie y muestra el resumen', async () => {
    let enviado
    const { user } = await abrir({
      'POST /reservas/periodicas': (cuerpo) => {
        enviado = cuerpo
        return { status: 201, json: SERIE }
      },
    })

    await completar(user)
    await confirmar(user)

    expect(await screen.findByText('3 reservas confirmadas ✓')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Todos los martes de 10:00 a 12:00, del mar 3/11 al mar 17/11')
    expect(enviado).toEqual({
      espacio_id: 1,
      fecha: '2026-11-03',
      hasta: '2026-11-17',
      hora_inicio: '10:00',
      hora_fin: '12:00',
      motivo: 'Clase especial',
      catedra: 'Ingeniería de Software 2',
    })
  })

  it('si alguna fecha choca, muestra cuáles y no se reserva ninguna', async () => {
    const { user } = await abrir({
      'POST /reservas/periodicas': {
        status: 409,
        json: { detail: 'No se reservó ninguna fecha: el espacio Aula 101 ya está ocupado el 10/11 (reservado de 10:00 a 12:00).' },
      },
    })

    await completar(user)
    await confirmar(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('No se reservó ninguna fecha')
    expect(screen.getByRole('alert')).toHaveTextContent('10/11')
    expect(screen.getByRole('button', { name: 'Confirmar reserva' })).toBeInTheDocument()
  })

  it('pide la fecha de fin y que no sea anterior a la primera', async () => {
    const { fetchFalso, user } = await abrir()

    await completar(user, null)
    await confirmar(user)
    expect(screen.getByText('Elegí hasta qué fecha se repite.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Repetir hasta *'), { target: { value: '2026-11-02' } })
    await confirmar(user)
    expect(screen.getByText('Tiene que ser después de la primera fecha.')).toBeInTheDocument()

    expect(fetchFalso.mock.calls.some(([url]) => url === '/api/reservas/periodicas')).toBe(false)
  })

  it('sin tildar "repetir" hace una reserva suelta', async () => {
    const { fetchFalso, user } = await abrir({ 'POST /reservas': { status: 201, json: reserva(9, '2026-11-03', { serie_id: null }) } })

    await user.type(screen.getByLabelText('Cátedra *'), 'IS2')
    await user.selectOptions(screen.getByLabelText('Motivo *'), 'Parcial')
    await confirmar(user)

    expect(await screen.findByText('Reserva confirmada ✓')).toBeInTheDocument()
    expect(fetchFalso.mock.calls.some(([url]) => url === '/api/reservas/periodicas')).toBe(false)
  })

  it('el alumno no ve la opción de repetir', async () => {
    await abrir({}, ALUMNO, '/reservar/7?fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00')

    expect(screen.queryByLabelText(/Repetir todas las semanas/)).not.toBeInTheDocument()
  })
})

describe('serie en mis reservas (HU-12)', () => {
  async function abrir(reservas = [...SERIE, reserva(4, '2026-11-05', { serie_id: null, espacio: { ...AULA_101, nombre: 'Aula 102' } })], rutas = {}) {
    const fetchFalso = mockApi({ ...conSesion(), 'GET /reservas': { json: reservas }, ...rutas })
    mostrar('/mis-reservas', { token: DOCENTE.token })
    await screen.findByRole('table')
    return { fetchFalso, user: userEvent.setup() }
  }
  const tabla = () => screen.getByRole('table')

  it('las de una serie llevan la marca "Semanal"', async () => {
    await abrir()

    expect(within(tabla()).getAllByText('Semanal')).toHaveLength(3)
  })

  it('se puede cancelar toda la serie de una vez', async () => {
    const { fetchFalso, user } = await abrir(undefined, { 'POST /reservas/series/serie1/cancelar': { json: SERIE } })

    await user.click(within(tabla()).getByRole('button', { name: /Cancelar Aula 101 · mar 10\/11/ }))
    await user.click(screen.getByLabelText('Cancelar toda la serie semanal (3 fechas)'))
    await user.click(screen.getByRole('button', { name: 'Sí, cancelar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Se cancelaron 3 reservas de la serie de Aula 101.')
    expect(within(tabla()).queryByText('Aula 101')).not.toBeInTheDocument()
    expect(within(tabla()).getByText('Aula 102')).toBeInTheDocument()
    expect(fetchFalso.mock.calls.some(([url]) => url === '/api/reservas/series/serie1/cancelar')).toBe(true)
  })

  it('sin tildar la serie se cancela solo esa fecha', async () => {
    const { user } = await abrir(undefined, { 'POST /reservas/2/cancelar': { json: { ...SERIE[1], estado: 'cancelada' } } })

    await user.click(within(tabla()).getByRole('button', { name: /Cancelar Aula 101 · mar 10\/11/ }))
    await user.click(screen.getByRole('button', { name: 'Sí, cancelar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Reserva cancelada: Aula 101 · mar 10/11')
    expect(within(tabla()).getAllByText('Semanal')).toHaveLength(2)
  })

  it('una reserva suelta no ofrece cancelar la serie', async () => {
    const { user } = await abrir()

    await user.click(within(tabla()).getByRole('button', { name: /Cancelar Aula 102/ }))

    expect(screen.queryByLabelText(/Cancelar toda la serie/)).not.toBeInTheDocument()
  })

  it('si de la serie queda una sola fecha, no ofrece cancelar la serie', async () => {
    const { user } = await abrir([SERIE[2]])

    await user.click(within(tabla()).getByRole('button', { name: /Cancelar Aula 101/ }))

    expect(screen.queryByLabelText(/Cancelar toda la serie/)).not.toBeInTheDocument()
  })
})

describe('día de la semana en plural', () => {
  it.each([
    ['2026-11-02', 'lunes'],
    ['2026-11-04', 'miércoles'],
    ['2026-11-07', 'sábados'],
    ['2026-11-08', 'domingos'],
  ])('%s -> todos los %s', (fecha, esperado) => {
    expect(diaSemanaPlural(fecha)).toBe(esperado)
  })
})

describe('error de la serie que no es un choque', () => {
  it('muestra el motivo sin marcar los horarios', async () => {
    mockApi({
      ...conSesion(),
      'GET /espacios/1': { json: AULA_101 },
      'POST /reservas/periodicas': { status: 422, json: { detail: 'Una reserva periódica puede tener hasta 26 semanas.' } },
    })
    mostrar(RUTA, { token: DOCENTE.token })
    await screen.findByText('Aula 101')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Cátedra *'), 'IS2')
    await user.selectOptions(screen.getByLabelText('Motivo *'), 'Parcial')
    await user.click(screen.getByLabelText(/Repetir todas las semanas/))
    fireEvent.change(screen.getByLabelText('Repetir hasta *'), { target: { value: '2027-10-01' } })
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('hasta 26 semanas')
    expect(screen.getByLabelText('Desde *')).toHaveAttribute('aria-invalid', 'false')
  })
})
