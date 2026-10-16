import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import App from '../src/App.jsx'

function mostrar(ruta) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  )
}

describe('pantalla de inicio', () => {
  it('avisa cuando el servidor está conectado', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ status: 'ok' })))

    mostrar('/')

    expect(screen.getByText('Conectando con el servidor…')).toBeInTheDocument()
    expect(await screen.findByText('Servidor conectado.')).toBeInTheDocument()
  })

  it('avisa cuando no llega al servidor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    mostrar('/')

    expect(await screen.findByText(/No se pudo conectar con el servidor/)).toBeInTheDocument()
  })
})

describe('rutas', () => {
  it('muestra la barra de navegación en todas las pantallas', () => {
    mostrar('/buscar')

    expect(screen.getByRole('link', { name: 'Reserva' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('heading', { name: 'Buscar aulas' })).toBeInTheDocument()
  })

  it('muestra la pantalla de login', () => {
    mostrar('/login')

    expect(screen.getByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
  })

  it('una dirección que no existe muestra "Página no encontrada"', () => {
    mostrar('/no-existe')

    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/')
  })
})
