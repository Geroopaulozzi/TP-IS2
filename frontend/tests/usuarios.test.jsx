import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { ADMIN, DOCENTE, conSesion, mockApi, mostrar } from './helpers.jsx'

const ANA = { id: 5, username: 'aruiz', nombre: 'Ana Ruiz', email: 'ana@fi.uba.ar', rol: 'alumno' }
const LAURA = { id: 1, username: 'docente', nombre: 'Laura Gómez', email: 'docente@reserva.local', rol: 'docente' }
const YO = { ...ADMIN.usuario }
const USUARIOS = [YO, ANA, LAURA]

function backend(cambio = (cuerpo) => ({ json: { ...ANA, rol: cuerpo.rol } })) {
  return mockApi({
    ...conSesion(ADMIN),
    'GET /usuarios': { json: USUARIOS },
    'PATCH /usuarios/5/rol': cambio,
  })
}

async function abrir() {
  mostrar('/usuarios', { token: ADMIN.token })
  await screen.findByText('Ana Ruiz')
  return userEvent.setup()
}

// Dentro de la lista: el nombre del admin también aparece en la barra superior
const fila = (nombre) =>
  within(document.querySelector('.usuarios')).getByText(nombre).closest('li')

describe('asignar roles (HU-15, admin)', () => {
  it('lista los usuarios con usuario, mail y rol', async () => {
    backend()
    await abrir()

    expect(within(fila('Ana Ruiz')).getByText('aruiz · ana@fi.uba.ar')).toBeInTheDocument()
    expect(screen.getByLabelText('Rol de Ana Ruiz')).toHaveValue('alumno')
    expect(screen.getByLabelText('Rol de Laura Gómez')).toHaveValue('docente')
  })

  it('al elegir otro rol lo guarda y lo avisa', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await user.selectOptions(screen.getByLabelText('Rol de Ana Ruiz'), 'Docente')

    expect(await screen.findByRole('status')).toHaveTextContent('Ana Ruiz ahora es Docente.')
    expect(screen.getByLabelText('Rol de Ana Ruiz')).toHaveValue('docente')
    const [, opciones] = fetchFalso.mock.calls.find(([url]) => url === '/api/usuarios/5/rol')
    expect(opciones.method).toBe('PATCH')
    expect(JSON.parse(opciones.body)).toEqual({ rol: 'docente' })
  })

  it('si el backend lo rechaza, muestra el motivo y deja el rol que tenía', async () => {
    backend(() => ({ status: 404, json: { detail: 'No existe ese usuario.' } }))
    const user = await abrir()

    await user.selectOptions(screen.getByLabelText('Rol de Ana Ruiz'), 'Docente')

    expect(await screen.findByRole('alert')).toHaveTextContent('No existe ese usuario.')
    expect(screen.getByLabelText('Rol de Ana Ruiz')).toHaveValue('alumno')
  })

  it('el admin no puede cambiar su propio rol', async () => {
    backend()
    await abrir()

    expect(within(fila(YO.nombre)).getByText('(vos)')).toBeInTheDocument()
    expect(screen.getByLabelText(`Rol de ${YO.nombre}`)).toBeDisabled()
    expect(screen.getByLabelText('Rol de Ana Ruiz')).toBeEnabled()
  })

  it('filtra por nombre, usuario o mail', async () => {
    backend()
    const user = await abrir()
    const filtro = screen.getByLabelText('Buscar por nombre, usuario o mail')

    await user.type(filtro, 'fi.uba')
    expect(screen.getByText('Ana Ruiz')).toBeInTheDocument()
    expect(screen.queryByText('Laura Gómez')).not.toBeInTheDocument()

    await user.clear(filtro)
    await user.type(filtro, 'DOCENTE')
    expect(screen.getByText('Laura Gómez')).toBeInTheDocument()
    expect(screen.queryByText('Ana Ruiz')).not.toBeInTheDocument()

    await user.clear(filtro)
    await user.type(filtro, 'nadie')
    expect(screen.getByText('Ningún usuario coincide con la búsqueda.')).toBeInTheDocument()
  })

  it('muestra el error si no se pueden cargar los usuarios', async () => {
    mockApi({ ...conSesion(ADMIN), 'GET /usuarios': { status: 500, json: { detail: 'Error del servidor' } } })

    mostrar('/usuarios', { token: ADMIN.token })

    expect(await screen.findByRole('alert')).toHaveTextContent('Error del servidor')
  })

  it('el admin ve "Usuarios" en la barra', async () => {
    backend()
    await abrir()

    expect(screen.getByRole('link', { name: 'Usuarios' })).toHaveAttribute('href', '/usuarios')
  })
})

describe('otros roles', () => {
  it('no ven "Usuarios" en la barra', async () => {
    mockApi({ ...conSesion(DOCENTE), 'GET /reservas': { json: [] } })

    mostrar('/mis-reservas', { token: DOCENTE.token })
    await screen.findByRole('heading', { name: 'Mis reservas' })

    expect(screen.queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument()
  })

  it('si entran a /usuarios ven que es solo para el admin, sin pedir la lista', async () => {
    const fetchFalso = mockApi(conSesion(DOCENTE))

    mostrar('/usuarios', { token: DOCENTE.token })

    expect(await screen.findByRole('alert')).toHaveTextContent('Esta pantalla es solo para el administrador.')
    expect(fetchFalso.mock.calls.some(([url]) => url === '/api/usuarios')).toBe(false)
  })
})
