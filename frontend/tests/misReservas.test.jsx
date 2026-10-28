import { screen, within } from '@testing-library/react'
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
