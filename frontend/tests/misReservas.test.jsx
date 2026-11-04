import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { ADMIN, DOCENTE, conSesion, mockApi, mostrar } from './helpers.jsx'

const AULA_101 = {
  id: 1,
  nombre: 'Aula 101',
  tipo: 'aula',
  capacidad: 40,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [{ id: 2, nombre: 'Proyector' }],
}
const LAB_1 = {
  id: 5,
  nombre: 'Laboratorio de Computación 1',
  tipo: 'laboratorio',
  capacidad: 30,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [{ id: 1, nombre: 'PCs' }],
}
const SALA_A = {
  id: 7,
  nombre: 'Sala de estudio A',
  tipo: 'sala_estudio',
  capacidad: 8,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [],
}

const DOCENTE_RESERVA = {
  id: 1,
  fecha: '2026-11-03',
  hora_inicio: '08:00',
  hora_fin: '10:00',
  motivo: 'Parcial',
  catedra: 'Ingeniería de Software 2',
  estado: 'confirmada',
  espacio: AULA_101,
  usuario: { id: 1, username: 'docente', nombre: 'Laura Gómez', email: 'docente@reserva.local', rol: 'docente' },
}
const DOCENTE_RESERVA_2 = {
  ...DOCENTE_RESERVA,
  id: 2,
  fecha: '2026-11-05',
  hora_inicio: '14:00',
  hora_fin: '16:00',
  motivo: 'Clase especial',
  espacio: LAB_1,
}
const ALUMNO_RESERVA = {
  ...DOCENTE_RESERVA,
  id: 3,
  fecha: '2026-11-04',
  hora_inicio: '10:00',
  hora_fin: '12:00',
  motivo: 'Estudio grupal',
  catedra: null,
  espacio: SALA_A,
  usuario: { id: 2, username: 'alumno', nombre: 'Martín Pérez', email: 'alumno@reserva.local', rol: 'alumno' },
}

function backend({ sesion = DOCENTE, reservas = [DOCENTE_RESERVA, DOCENTE_RESERVA_2] } = {}) {
  return mockApi({
    ...conSesion(sesion),
    'GET /reservas': { json: reservas },
  })
}

async function abrir(sesion = DOCENTE) {
  mostrar('/mis-reservas', { token: sesion.token })
  await screen.findByRole('heading', { name: 'Mis reservas' })
}

describe('ver mis reservas (HU-09)', () => {
  it('muestra las reservas con espacio, sede, fecha, horario y motivo', async () => {
    backend()
    await abrir()

    const tabla = await screen.findByRole('table')
    const filas = within(tabla).getAllByRole('row').slice(1)

    expect(filas).toHaveLength(2)
    expect(filas[0]).toHaveTextContent('Aula 101')
    expect(filas[0]).toHaveTextContent('Paseo Colón')
    expect(filas[0]).toHaveTextContent('Mar 3/11')
    expect(filas[0]).toHaveTextContent('08:00 a 10:00')
    expect(filas[0]).toHaveTextContent('Parcial')
    expect(filas[1]).toHaveTextContent('Laboratorio de Computación 1')
  })

  it('en el celular hay una tarjeta por reserva', async () => {
    backend()
    await abrir()

    const lista = await screen.findByRole('list')
    const tarjetas = within(lista).getAllByRole('listitem')

    expect(tarjetas).toHaveLength(2)
    expect(tarjetas[0]).toHaveTextContent('Aula 101')
    expect(tarjetas[0]).toHaveTextContent('Mar 3/11 · 08:00 a 10:00')
  })

  it('si no tiene reservas muestra un mensaje y un acceso a buscar', async () => {
    backend({ reservas: [] })
    await abrir()

    expect(await screen.findByText('Todavía no tenés reservas.')).toBeInTheDocument()
    const tarjeta = screen.getByText('Todavía no tenés reservas.').closest('.card')
    expect(within(tarjeta).getByRole('link', { name: 'Buscar aulas' })).toHaveAttribute(
      'href',
      '/buscar',
    )
  })

  it('el admin ve las reservas de todos y la columna de usuario', async () => {
    backend({ sesion: ADMIN, reservas: [DOCENTE_RESERVA, ALUMNO_RESERVA] })
    await abrir(ADMIN)

    expect(await screen.findByRole('columnheader', { name: 'Usuario' })).toBeInTheDocument()
    expect(screen.getAllByText('Laura Gómez').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Martín Pérez').length).toBeGreaterThan(0)
  })

  it('el docente no ve la columna de usuario', async () => {
    backend()
    await abrir()

    await screen.findByRole('table')
    expect(screen.queryByRole('columnheader', { name: 'Usuario' })).not.toBeInTheDocument()
  })

  it('tiene el link a Mis reservas en la barra superior', async () => {
    backend()
    await abrir()

    expect(await screen.findByRole('link', { name: 'Mis reservas' })).toHaveAttribute(
      'href',
      '/mis-reservas',
    )
  })

  it('muestra el error si falla la API', async () => {
    mockApi({
      ...conSesion(),
      'GET /reservas': { status: 500, json: { detail: 'Error del servidor' } },
    })
    await abrir()

    expect(await screen.findByRole('alert')).toHaveTextContent('Error del servidor')
  })
})

describe('cancelar una reserva (HU-10)', () => {
  // La tabla (PC) y las tarjetas (celular) están las dos en la página: se usa la tabla
  const tabla = () => screen.getByRole('table')
  const cancelarDe = (nombre) => within(tabla()).getByRole('button', { name: new RegExp(`Cancelar ${nombre}`) })

  function backendConCancelar(respuesta = { json: { ...DOCENTE_RESERVA, estado: 'cancelada' } }) {
    return mockApi({
      ...conSesion(),
      'GET /reservas': { json: [DOCENTE_RESERVA, DOCENTE_RESERVA_2] },
      'POST /reservas/1/cancelar': respuesta,
    })
  }

  const huboCancelacion = (fetchFalso) =>
    fetchFalso.mock.calls.some(([url]) => url === '/api/reservas/1/cancelar')

  it('pide confirmación antes de cancelar', async () => {
    const fetchFalso = backendConCancelar()
    await abrir()
    const user = userEvent.setup()

    await user.click(cancelarDe('Aula 101'))

    const dialogo = screen.getByRole('dialog', { name: '¿Cancelar la reserva?' })
    expect(dialogo).toHaveTextContent('Aula 101 · mar 3/11, 08:00 a 10:00')
    expect(within(dialogo).getByRole('button', { name: 'No, volver' })).toHaveFocus()
    expect(huboCancelacion(fetchFalso)).toBe(false)
  })

  it('al confirmar la cancela, la saca de la lista y lo avisa', async () => {
    const fetchFalso = backendConCancelar()
    await abrir()
    const user = userEvent.setup()

    await user.click(cancelarDe('Aula 101'))
    await user.click(screen.getByRole('button', { name: 'Sí, cancelar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Reserva cancelada: Aula 101 · mar 3/11, 08:00 a 10:00.')
    expect(within(tabla()).queryByText('Aula 101')).not.toBeInTheDocument()
    expect(within(tabla()).getByText('Laboratorio de Computación 1')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const [, opciones] = fetchFalso.mock.calls.find(([url]) => url === '/api/reservas/1/cancelar')
    expect(opciones.method).toBe('POST')
  })

  it('"No, volver" cierra el diálogo sin cancelar', async () => {
    const fetchFalso = backendConCancelar()
    await abrir()
    const user = userEvent.setup()

    await user.click(cancelarDe('Aula 101'))
    await user.click(screen.getByRole('button', { name: 'No, volver' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(tabla()).getByText('Aula 101')).toBeInTheDocument()
    expect(huboCancelacion(fetchFalso)).toBe(false)
  })

  it('Escape también cierra el diálogo sin cancelar', async () => {
    const fetchFalso = backendConCancelar()
    await abrir()
    const user = userEvent.setup()

    await user.click(cancelarDe('Aula 101'))
    await user.keyboard('a')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(huboCancelacion(fetchFalso)).toBe(false)
  })

  it('si el backend la rechaza, muestra el motivo y la reserva sigue en la lista', async () => {
    backendConCancelar({ status: 409, json: { detail: 'La reserva ya empezó o ya pasó: no se puede cancelar.' } })
    await abrir()
    const user = userEvent.setup()

    await user.click(cancelarDe('Aula 101'))
    await user.click(screen.getByRole('button', { name: 'Sí, cancelar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('ya empezó o ya pasó')
    expect(within(tabla()).getByText('Aula 101')).toBeInTheDocument()
  })

  it('al cancelar la última, muestra que no quedan reservas', async () => {
    mockApi({
      ...conSesion(),
      'GET /reservas': { json: [DOCENTE_RESERVA] },
      'POST /reservas/1/cancelar': { json: { ...DOCENTE_RESERVA, estado: 'cancelada' } },
    })
    await abrir()
    const user = userEvent.setup()

    await user.click(cancelarDe('Aula 101'))
    await user.click(screen.getByRole('button', { name: 'Sí, cancelar' }))

    expect(await screen.findByText('Todavía no tenés reservas.')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Reserva cancelada')
  })

  it('el admin puede cancelar reservas de otros', async () => {
    mockApi({
      ...conSesion(ADMIN),
      'GET /reservas': { json: [ALUMNO_RESERVA] },
      'POST /reservas/3/cancelar': { json: { ...ALUMNO_RESERVA, estado: 'cancelada' } },
    })
    await abrir(ADMIN)
    const user = userEvent.setup()

    await user.click(cancelarDe('Sala de estudio A'))
    await user.click(screen.getByRole('button', { name: 'Sí, cancelar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Reserva cancelada: Sala de estudio A')
  })

  it('en el celular cada tarjeta tiene su botón para cancelar', async () => {
    backendConCancelar()
    await abrir()

    const tarjetas = screen.getAllByRole('listitem').filter((li) => li.classList.contains('reserva-card'))
    expect(tarjetas).toHaveLength(2)
    for (const tarjeta of tarjetas) {
      expect(within(tarjeta).getByRole('button', { name: /^Cancelar / })).toBeInTheDocument()
    }
  })
})
