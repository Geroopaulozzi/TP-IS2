import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { mockApi, mostrar } from './helpers.jsx'

async function completar(user, { password = 'Segura.2026', repetir = password } = {}) {
  await user.type(screen.getByLabelText('Nombre y apellido'), 'Ana Ruiz')
  await user.type(screen.getByLabelText('Usuario'), 'aruiz')
  await user.type(screen.getByLabelText('Mail'), 'ana@fi.uba.ar')
  await user.type(screen.getByLabelText('Contraseña'), password)
  await user.type(screen.getByLabelText('Repetir contraseña'), repetir)
  await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
}

describe('registro (HU-15)', () => {
  it('crea la cuenta y pide revisar el mail', async () => {
    const fetchFalso = mockApi({
      'POST /auth/registro': { status: 201, json: { mensaje: 'Te mandamos un mail a ana@fi.uba.ar para verificar la cuenta.' } },
    })
    mostrar('/registro')

    await completar(userEvent.setup())

    expect(await screen.findByRole('heading', { name: 'Revisá tu mail' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('ana@fi.uba.ar')
    expect(screen.getByRole('link', { name: 'Ir al login' })).toHaveAttribute('href', '/login')
    // No se manda el campo "repetir" al backend
    expect(JSON.parse(fetchFalso.mock.calls[0][1].body)).toEqual({
      nombre: 'Ana Ruiz',
      username: 'aruiz',
      email: 'ana@fi.uba.ar',
      password: 'Segura.2026',
    })
  })

  it('muestra el error del backend, por ejemplo usuario repetido', async () => {
    mockApi({ 'POST /auth/registro': { status: 409, json: { detail: 'Ya hay una cuenta con ese usuario.' } } })
    mostrar('/registro')

    await completar(userEvent.setup())

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya hay una cuenta con ese usuario.')
  })

  it('no manda nada si la contraseña no cumple las reglas (HU-14)', async () => {
    const fetchFalso = mockApi()
    mostrar('/registro')

    await completar(userEvent.setup(), { password: 'corta' })

    expect(screen.getByRole('alert')).toHaveTextContent('La contraseña no cumple los requisitos.')
    expect(fetchFalso).not.toHaveBeenCalled()
  })

  it('no manda nada si las contraseñas no coinciden', async () => {
    const fetchFalso = mockApi()
    mostrar('/registro')

    await completar(userEvent.setup(), { repetir: 'Otra.2026' })

    expect(screen.getByRole('alert')).toHaveTextContent('Las contraseñas no coinciden.')
    expect(fetchFalso).not.toHaveBeenCalled()
  })

  it('las reglas de la contraseña se tildan mientras se escribe (HU-14)', async () => {
    mockApi()
    mostrar('/registro')
    const user = userEvent.setup()
    const regla = (texto) => screen.getByText(texto, { exact: false }).closest('li')

    expect(regla('Al menos 8 caracteres')).not.toHaveClass('cumple')

    await user.type(screen.getByLabelText('Contraseña'), 'abcdefgh')

    expect(regla('Al menos 8 caracteres')).toHaveClass('cumple')
    expect(regla('Una minúscula')).toHaveClass('cumple')
    expect(regla('Una mayúscula')).not.toHaveClass('cumple')
  })

  it('avisa que las cuentas nuevas son de alumno', () => {
    mockApi()
    mostrar('/registro')

    expect(screen.getByText(/Las cuentas nuevas son de alumno/)).toBeInTheDocument()
  })
})
