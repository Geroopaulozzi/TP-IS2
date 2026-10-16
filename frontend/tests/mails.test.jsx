import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { mockApi, mostrar } from './helpers.jsx'

describe('verificar el mail (HU-15)', () => {
  it('con el link del mail verifica la cuenta', async () => {
    const fetchFalso = mockApi({
      'POST /auth/verificar-mail': { json: { mensaje: 'Listo, tu mail está verificado. Ya podés iniciar sesión.' } },
    })

    mostrar('/verificar-mail?token=abc123')

    expect(screen.getByText('Verificando…')).toBeInTheDocument()
    expect(await screen.findByRole('status')).toHaveTextContent('tu mail está verificado')
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', '/login')
    expect(JSON.parse(fetchFalso.mock.calls[0][1].body)).toEqual({ token: 'abc123' })
  })

  it('con un link vencido ofrece pedir otro', async () => {
    mockApi({
      'POST /auth/verificar-mail': { status: 400, json: { detail: 'El link no es válido o ya venció.' } },
    })

    mostrar('/verificar-mail?token=viejo')

    expect(await screen.findByRole('status')).toHaveTextContent('ya venció')
    expect(screen.getByRole('link', { name: 'Pedir un link nuevo' })).toHaveAttribute('href', '/verificar-mail')
  })

  it('sin link permite pedir que se reenvíe el mail', async () => {
    const fetchFalso = mockApi({
      'POST /auth/reenviar-verificacion': { status: 202, json: { mensaje: 'Si hay una cuenta sin verificar con ese mail, te mandamos el link de nuevo.' } },
    })
    mostrar('/verificar-mail')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Mail'), 'ana@fi.uba.ar')
    await user.click(screen.getByRole('button', { name: 'Reenviar mail' }))

    expect(await screen.findByRole('status')).toHaveTextContent('te mandamos el link de nuevo')
    expect(JSON.parse(fetchFalso.mock.calls[0][1].body)).toEqual({ email: 'ana@fi.uba.ar' })
  })
})

describe('recuperar la contraseña (HU-16)', () => {
  it('pide el link con el mail y muestra la respuesta del backend', async () => {
    const fetchFalso = mockApi({
      'POST /auth/recuperar-password': { status: 202, json: { mensaje: 'Si hay una cuenta con ese mail, te mandamos un link.' } },
    })
    mostrar('/recuperar-password')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Mail'), 'docente@reserva.local')
    await user.click(screen.getByRole('button', { name: 'Mandar link' }))

    expect(await screen.findByRole('status')).toHaveTextContent('te mandamos un link')
    expect(fetchFalso.mock.calls[0][0]).toBe('/api/auth/recuperar-password')
  })

  it('si el backend no responde, lo avisa', async () => {
    mockApi({ 'POST /auth/recuperar-password': { status: 500 } })
    mostrar('/recuperar-password')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Mail'), 'docente@reserva.local')
    await user.click(screen.getByRole('button', { name: 'Mandar link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Error 500')
  })
})

describe('elegir contraseña nueva (HU-16)', () => {
  async function cambiar(user, password, repetir = password) {
    await user.type(screen.getByLabelText('Contraseña nueva'), password)
    await user.type(screen.getByLabelText('Repetir contraseña'), repetir)
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
  }

  it('con el link del mail cambia la contraseña', async () => {
    const fetchFalso = mockApi({
      'POST /auth/restablecer-password': { json: { mensaje: 'Listo, tu contraseña cambió.' } },
    })
    mostrar('/restablecer-password?token=xyz')

    await cambiar(userEvent.setup(), 'Nueva.Clave1')

    expect(await screen.findByRole('heading', { name: 'Contraseña cambiada' })).toBeInTheDocument()
    expect(JSON.parse(fetchFalso.mock.calls[0][1].body)).toEqual({ token: 'xyz', password: 'Nueva.Clave1' })
  })

  it('muestra el error si el link venció', async () => {
    mockApi({
      'POST /auth/restablecer-password': { status: 400, json: { detail: 'El link no es válido o ya venció.' } },
    })
    mostrar('/restablecer-password?token=viejo')

    await cambiar(userEvent.setup(), 'Nueva.Clave1')

    expect(await screen.findByRole('alert')).toHaveTextContent('ya venció')
  })

  it('no manda nada si la contraseña no cumple las reglas o no coincide', async () => {
    const fetchFalso = mockApi()
    mostrar('/restablecer-password?token=xyz')
    const user = userEvent.setup()

    await cambiar(user, 'corta')
    expect(screen.getByRole('alert')).toHaveTextContent('no cumple los requisitos')

    await user.clear(screen.getByLabelText('Contraseña nueva'))
    await user.clear(screen.getByLabelText('Repetir contraseña'))
    await cambiar(user, 'Nueva.Clave1', 'Otra.Clave1')
    expect(screen.getByRole('alert')).toHaveTextContent('no coinciden')

    expect(fetchFalso).not.toHaveBeenCalled()
  })

  it('sin token avisa que el link está incompleto', () => {
    mockApi()

    mostrar('/restablecer-password')

    expect(screen.getByRole('alert')).toHaveTextContent('El link está incompleto.')
    expect(screen.getByRole('link', { name: 'Pedir un link nuevo' })).toHaveAttribute('href', '/recuperar-password')
  })
})
