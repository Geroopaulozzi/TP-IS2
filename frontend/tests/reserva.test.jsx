import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ADMIN, ALUMNO, DOCENTE, conSesion, mockApi, mostrar } from './helpers.jsx'

const AULA_101 = {
  id: 1,
  nombre: 'Aula 101',
  tipo: 'aula',
  capacidad: 40,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [{ id: 2, nombre: 'Proyector' }],
}
const SALA_A = {
  id: 7,
  nombre: 'Sala de estudio A',
  tipo: 'sala_estudio',
  capacidad: 8,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [],
}
const CONFIRMADA = {
  id: 99,
  fecha: '2026-11-03',
  hora_inicio: '10:00',
  hora_fin: '12:00',
  motivo: 'Parcial',
  catedra: 'Ingeniería de Software 2',
  estado: 'confirmada',
  espacio: AULA_101,
}
const RUTA = '/reservar/1?fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00'
const RUTA_SALA = '/reservar/7?fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00'

function backend({ sesion = DOCENTE, reserva = { status: 201, json: CONFIRMADA } } = {}) {
  return mockApi({
    ...conSesion(sesion),
    'GET /espacios/1': { json: AULA_101 },
    'GET /espacios/7': { json: SALA_A },
    'POST /reservas': reserva,
  })
}

async function abrir(ruta = RUTA, sesion = DOCENTE) {
  mostrar(ruta, { token: sesion.token })
  await screen.findByRole('heading', { name: 'Nueva reserva' })
  await screen.findByText(/Aula 101|Sala de estudio A/)
  return userEvent.setup()
}

async function completarDocente(user) {
  await user.type(screen.getByLabelText('Cátedra *'), 'Ingeniería de Software 2')
  await user.selectOptions(screen.getByLabelText('Motivo *'), 'Parcial')
}

const confirmar = (user) => user.click(screen.getByRole('button', { name: 'Confirmar reserva' }))

const huboPost = (fetchFalso) =>
  fetchFalso.mock.calls.some(([url, opciones]) => url === '/api/reservas' && opciones.method === 'POST')

// "Hoy" es el lunes 2/11/2026 a las 9:00
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 2, 9, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('solicitar una reserva (HU-06)', () => {
  it('muestra el espacio y precarga la fecha y el horario de la búsqueda', async () => {
    backend()
    await abrir()

    expect(screen.getByText('Aula 101')).toBeInTheDocument()
    expect(screen.getByText(/Paseo Colón · 40 personas · Proyector/)).toBeInTheDocument()
    expect(screen.getByLabelText('Fecha *')).toHaveValue('2026-11-03')
    expect(screen.getByLabelText('Desde *')).toHaveValue('10:00')
    expect(screen.getByLabelText('Hasta *')).toHaveValue('12:00')
    expect(screen.getByRole('link', { name: /Volver a los resultados/ })).toHaveAttribute(
      'href',
      '/buscar?fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00',
    )
    expect(screen.getByRole('link', { name: 'Cancelar' })).toBeInTheDocument()
  })

  it('no manda nada si faltan la cátedra y el motivo', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await confirmar(user)

    expect(await screen.findByText('Indicá la cátedra.')).toBeInTheDocument()
    expect(screen.getByText('Indicá el motivo.')).toBeInTheDocument()
    expect(huboPost(fetchFalso)).toBe(false)
  })

  it('manda la cátedra y el motivo elegido en la lista', async () => {
    let enviado
    backend({
      reserva: (cuerpo) => {
        enviado = cuerpo
        return { status: 201, json: CONFIRMADA }
      },
    })
    const user = await abrir()

    await completarDocente(user)
    await confirmar(user)

    expect(await screen.findByText(/Reserva confirmada/)).toBeInTheDocument()
    expect(enviado).toEqual({
      espacio_id: 1,
      fecha: '2026-11-03',
      hora_inicio: '10:00',
      hora_fin: '12:00',
      motivo: 'Parcial',
      catedra: 'Ingeniería de Software 2',
    })
  })

  it('muestra el resumen de la reserva confirmada', async () => {
    backend()
    const user = await abrir()

    await completarDocente(user)
    await confirmar(user)

    expect(await screen.findByText('Reserva confirmada ✓')).toBeInTheDocument()
    expect(screen.getByText('Aula 101')).toBeInTheDocument()
    expect(screen.getByText(/Mar 3\/11 · 10:00 a 12:00/)).toBeInTheDocument()
    expect(screen.getByText(/Parcial · Ingeniería de Software 2/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver mis reservas' })).toHaveAttribute(
      'href',
      '/mis-reservas',
    )
    expect(screen.getByRole('link', { name: 'Buscar otra aula' })).toHaveAttribute(
      'href',
      '/buscar?fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00',
    )
  })

  it('si el horario se solapa muestra el choque y marca los horarios', async () => {
    backend({
      reserva: {
        status: 409,
        json: {
          detail: 'El espacio Aula 101 ya está reservado de 10:30 a 12:00. Elegí otro horario u otro espacio.',
        },
      },
    })
    const user = await abrir()

    await completarDocente(user)
    await confirmar(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(/10:30 a 12:00/)
    expect(screen.getByLabelText('Desde *')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Hasta *')).toHaveAttribute('aria-invalid', 'true')
  })

  it('no envía si la hora de fin no es posterior a la de inicio', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await completarDocente(user)
    await user.selectOptions(screen.getByLabelText('Hasta *'), '10:00')
    await confirmar(user)

    expect(await screen.findByText('Tiene que ser después de la hora de inicio.')).toBeInTheDocument()
    expect(huboPost(fetchFalso)).toBe(false)
  })
})

describe('reserva de alumnos y centro (HU-08)', () => {
  it('el alumno no ve cátedra y escribe el motivo', async () => {
    let enviado
    backend({
      sesion: ALUMNO,
      reserva: (cuerpo) => {
        enviado = cuerpo
        return {
          status: 201,
          json: { ...CONFIRMADA, motivo: 'Estudio grupal', catedra: null, espacio: SALA_A },
        }
      },
    })
    const user = await abrir(RUTA_SALA, ALUMNO)

    expect(screen.queryByLabelText('Cátedra *')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Motivo *'), 'Estudio grupal')
    await confirmar(user)

    expect(await screen.findByText(/Reserva confirmada/)).toBeInTheDocument()
    expect(enviado).toEqual({
      espacio_id: 7,
      fecha: '2026-11-03',
      hora_inicio: '10:00',
      hora_fin: '12:00',
      motivo: 'Estudio grupal',
    })
    expect(enviado.catedra).toBeUndefined()
  })
})

describe('fecha y horario de la reserva (HU-06)', () => {
  it('no deja reservar en una fecha que ya pasó', async () => {
    const fetchFalso = backend()
    const user = await abrir('/reservar/1?fecha=2026-11-01&hora_inicio=10%3A00&hora_fin=12%3A00')

    await completarDocente(user)
    await confirmar(user)

    expect(await screen.findByText('La fecha ya pasó.')).toBeInTheDocument()
    expect(huboPost(fetchFalso)).toBe(false)
  })

  it('hoy no deja reservar un horario que ya pasó', async () => {
    const fetchFalso = backend()
    const user = await abrir('/reservar/1?fecha=2026-11-02&hora_inicio=08%3A30&hora_fin=10%3A00')

    await completarDocente(user)
    await confirmar(user)

    expect(await screen.findByText('Ese horario ya pasó.')).toBeInTheDocument()
    expect(huboPost(fetchFalso)).toBe(false)
  })

  it('sin fecha ni horario en el link pide elegirlos', async () => {
    const fetchFalso = backend()
    const user = await abrir('/reservar/1')

    await completarDocente(user)
    await confirmar(user)

    expect(await screen.findByText('Elegí una fecha.')).toBeInTheDocument()
    expect(screen.getByText('Elegí la hora de inicio.')).toBeInTheDocument()
    expect(screen.getByText('Elegí la hora de fin.')).toBeInTheDocument()
    expect(huboPost(fetchFalso)).toBe(false)
  })
})

describe('espacio que no se puede cargar', () => {
  it('muestra el error y ofrece volver a buscar', async () => {
    mockApi({ ...conSesion(), 'GET /espacios/999': { status: 404, json: { detail: 'El espacio no existe.' } } })

    mostrar('/reservar/999?fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00', { token: DOCENTE.token })

    expect(await screen.findByRole('alert')).toHaveTextContent('El espacio no existe.')
    expect(screen.getByRole('link', { name: 'Volver a buscar' })).toHaveAttribute(
      'href',
      '/buscar?fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00',
    )
    expect(screen.queryByRole('button', { name: 'Confirmar reserva' })).not.toBeInTheDocument()
  })
})

describe('reserva del administrador', () => {
  it('no pide cátedra y escribe el motivo', async () => {
    let enviado
    backend({
      sesion: ADMIN,
      reserva: (cuerpo) => {
        enviado = cuerpo
        return { status: 201, json: { ...CONFIRMADA, motivo: 'Acto de colación', catedra: null } }
      },
    })
    const user = await abrir(RUTA, ADMIN)

    expect(screen.queryByLabelText('Cátedra *')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Motivo *'), 'Acto de colación')
    await confirmar(user)

    expect(await screen.findByText(/Reserva confirmada/)).toBeInTheDocument()
    expect(enviado.motivo).toBe('Acto de colación')
    expect(enviado.catedra).toBeUndefined()
  })
})
