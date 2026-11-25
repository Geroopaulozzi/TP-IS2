import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { ADMIN, DOCENTE, conSesion, mockApi, mostrar } from './helpers.jsx'

const PASEO = { id: 1, nombre: 'Paseo Colón' }
const HERAS = { id: 2, nombre: 'Las Heras' }
const PROYECTOR = { id: 1, nombre: 'Proyector' }
const PCS = { id: 2, nombre: 'PCs' }
const AULA_101 = { id: 10, nombre: 'Aula 101', tipo: 'aula', capacidad: 40, sede: PASEO, equipamiento: [PROYECTOR] }
const SALA = { id: 11, nombre: 'Sala de estudio 1', tipo: 'sala_estudio', capacidad: 8, sede: HERAS, equipamiento: [] }

function backend(rutas = {}) {
  return mockApi({
    ...conSesion(ADMIN),
    'GET /espacios': { json: [AULA_101, SALA] },
    'GET /sedes': { json: [HERAS, PASEO] },
    'GET /equipamiento': { json: [PCS, PROYECTOR] },
    ...rutas,
  })
}

async function abrir() {
  mostrar('/espacios', { token: ADMIN.token })
  await screen.findByText('Aula 101')
  return userEvent.setup()
}

const cuerpoDe = (fetchFalso, url, metodo) => {
  const [, opciones] = fetchFalso.mock.calls.find(([u, o]) => u === url && o.method === metodo)
  return JSON.parse(opciones.body)
}

describe('gestión de espacios (admin)', () => {
  it('lista los espacios con tipo, sede, capacidad y equipamiento', async () => {
    backend()
    await abrir()

    expect(screen.getByText('Aula · Paseo Colón · 40 personas · Proyector')).toBeInTheDocument()
    expect(screen.getByText('Sala de estudio · Las Heras · 8 personas')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Espacios' })).toBeInTheDocument()
  })

  it('no ofrece borrar espacios', async () => {
    backend()
    await abrir()

    expect(screen.queryByRole('button', { name: /borrar|eliminar/i })).not.toBeInTheDocument()
  })

  it('crea un espacio nuevo y lo agrega a la lista', async () => {
    const nuevo = { id: 12, nombre: 'Aula 301', tipo: 'laboratorio', capacidad: 50, sede: PASEO, equipamiento: [PCS] }
    const fetchFalso = backend({ 'POST /espacios': { status: 201, json: nuevo } })
    const user = await abrir()

    await user.click(screen.getByRole('button', { name: 'Nuevo espacio' }))
    await user.type(screen.getByLabelText('Nombre *'), '  Aula 301 ')
    await user.selectOptions(screen.getByLabelText('Tipo *'), 'Laboratorio')
    await user.selectOptions(screen.getByLabelText('Sede *'), 'Paseo Colón')
    await user.type(screen.getByLabelText('Capacidad *'), '50')
    await user.click(screen.getByLabelText('PCs'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Aula 301 creado.')
    expect(cuerpoDe(fetchFalso, '/api/espacios', 'POST')).toEqual({
      nombre: 'Aula 301', tipo: 'laboratorio', capacidad: 50, sede_id: 1, equipamiento_ids: [2],
    })
    expect(screen.getByText('Aula 301')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Datos del espacio' })).not.toBeInTheDocument()
  })

  it('no envía el formulario incompleto', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await user.click(screen.getByRole('button', { name: 'Nuevo espacio' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByText('Indicá el nombre.')).toBeInTheDocument()
    expect(screen.getByText('La capacidad tiene que ser mayor a 0.')).toBeInTheDocument()
    expect(screen.getByText('Elegí la sede.')).toBeInTheDocument()
    expect(fetchFalso.mock.calls.some(([, o]) => o.method === 'POST')).toBe(false)
  })

  it('modifica un espacio con sus datos ya cargados', async () => {
    const fetchFalso = backend({
      'PUT /espacios/10': (cuerpo) => ({ json: { ...AULA_101, capacidad: cuerpo.capacidad, equipamiento: [] } }),
    })
    const user = await abrir()

    await user.click(screen.getByRole('button', { name: 'Modificar Aula 101' }))
    expect(screen.getByLabelText('Nombre *')).toHaveValue('Aula 101')
    expect(screen.getByLabelText('Sede *')).toHaveValue('1')
    expect(screen.getByLabelText('Proyector')).toBeChecked()

    await user.clear(screen.getByLabelText('Capacidad *'))
    await user.type(screen.getByLabelText('Capacidad *'), '45')
    await user.click(screen.getByLabelText('Proyector'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Aula 101 modificado.')
    expect(cuerpoDe(fetchFalso, '/api/espacios/10', 'PUT')).toMatchObject({ capacidad: 45, equipamiento_ids: [] })
    expect(screen.getByText('Aula · Paseo Colón · 45 personas')).toBeInTheDocument()
  })

  it('si el backend lo rechaza, muestra el motivo y deja el formulario abierto', async () => {
    backend({ 'POST /espacios': { status: 409, json: { detail: 'Ya hay un espacio llamado Aula 101 en esa sede.' } } })
    const user = await abrir()

    await user.click(screen.getByRole('button', { name: 'Nuevo espacio' }))
    await user.type(screen.getByLabelText('Nombre *'), 'Aula 101')
    await user.selectOptions(screen.getByLabelText('Sede *'), 'Paseo Colón')
    await user.type(screen.getByLabelText('Capacidad *'), '40')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya hay un espacio llamado Aula 101 en esa sede.')
    expect(screen.getByRole('form', { name: 'Datos del espacio' })).toBeInTheDocument()
  })

  it('cancelar cierra el formulario sin guardar', async () => {
    backend()
    const user = await abrir()

    await user.click(screen.getByRole('button', { name: 'Nuevo espacio' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('form', { name: 'Datos del espacio' })).not.toBeInTheDocument()
  })

  it('si no se pueden cargar los espacios, lo avisa', async () => {
    backend({ 'GET /espacios': { status: 500, json: { detail: 'Error del servidor' } } })
    mostrar('/espacios', { token: ADMIN.token })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('sin equipamiento cargado no muestra los checkboxes', async () => {
    backend({ 'GET /equipamiento': { json: [] } })
    const user = await abrir()

    await user.click(screen.getByRole('button', { name: 'Nuevo espacio' }))

    expect(screen.queryByText('Equipamiento')).not.toBeInTheDocument()
  })

  it('un docente no ve la sección ni puede usar la pantalla', async () => {
    mockApi(conSesion(DOCENTE))
    mostrar('/espacios', { token: DOCENTE.token })

    expect(await screen.findByText('Esta pantalla es solo para el administrador.')).toBeInTheDocument()
    expect(within(screen.getByRole('navigation')).queryByText('Espacios')).not.toBeInTheDocument()
  })
})
