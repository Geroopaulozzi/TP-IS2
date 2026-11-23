import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DOCENTE, conSesion, mockApi, mostrar } from './helpers.jsx'

describe('rutas protegidas (HU-01)', () => {
  it('sin sesión, cualquier pantalla manda al login', async () => {
    mockApi()

    mostrar('/buscar')

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
  })

  it('con sesión guardada, la abre sin pedir login', async () => {
    mockApi(conSesion())

    mostrar('/buscar', { token: DOCENTE.token })

    expect(screen.getByText('Cargando…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Buscar aulas' })).toBeInTheDocument()
  })

  it('el inicio lleva a la búsqueda', async () => {
    mockApi(conSesion())

    mostrar('/', { token: DOCENTE.token })

    expect(await screen.findByRole('heading', { name: 'Buscar aulas' })).toBeInTheDocument()
  })

  it('si el token guardado ya no sirve, lo borra y pide login', async () => {
    mockApi({ 'GET /auth/me': { status: 401, json: { detail: 'Tenés que iniciar sesión' } } })

    mostrar('/buscar', { token: 'vencido' })

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(sessionStorage.getItem('reserva.token')).toBeNull()
  })

  it('si el backend no responde, pide login sin borrar el token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    mostrar('/buscar', { token: DOCENTE.token })

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(sessionStorage.getItem('reserva.token')).toBe(DOCENTE.token)
  })

  it('con sesión, login y registro llevan a la búsqueda', async () => {
    mockApi(conSesion())

    mostrar('/registro', { token: DOCENTE.token })

    expect(await screen.findByRole('heading', { name: 'Buscar aulas' })).toBeInTheDocument()
  })
})

describe('barra superior', () => {
  it('con sesión muestra el nombre y el rol del usuario', async () => {
    mockApi(conSesion())

    mostrar('/buscar', { token: DOCENTE.token })

    expect(await screen.findByText('Laura Gómez')).toBeInTheDocument()
    expect(screen.getByText('Docente')).toBeInTheDocument()
    // Las iniciales en el círculo
    expect(screen.getByText('LG')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Buscar aulas' })).toBeInTheDocument()
  })

  it('sin sesión solo muestra la marca', async () => {
    mockApi()

    mostrar('/login')

    expect(await screen.findByRole('link', { name: 'Reserva' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salir' })).not.toBeInTheDocument()
  })
})

describe('página no encontrada', () => {
  it('una dirección que no existe muestra "Página no encontrada"', () => {
    mockApi()

    mostrar('/no-existe')

    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/')
  })
})
