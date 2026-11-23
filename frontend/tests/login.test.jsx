import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import App from '../src/App.jsx'
import { SesionProvider } from '../src/context/SesionContext.jsx'
import { ALUMNO, DOCENTE, conSesion, mockApi, mostrar } from './helpers.jsx'

async function ingresar(usuario, password) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Usuario o mail'), usuario)
  await user.type(screen.getByLabelText('Contraseña'), password)
  await user.click(screen.getByRole('button', { name: 'Ingresar' }))
  return user
}

describe('login (HU-01)', () => {
  it('con datos correctos guarda la sesión y va a la búsqueda', async () => {
    const fetchFalso = mockApi({ 'POST /auth/login': { json: DOCENTE }, ...conSesion() })
    mostrar('/login')

    await ingresar('docente', 'Docente.2026')

    expect(await screen.findByRole('heading', { name: 'Buscar aulas' })).toBeInTheDocument()
    expect(sessionStorage.getItem('reserva.token')).toBe(DOCENTE.token)
    // No en localStorage, que comparten las pestañas: cada pestaña puede tener otro usuario
    expect(localStorage.getItem('reserva.token')).toBeNull()
    const [, opciones] = fetchFalso.mock.calls[0]
    expect(JSON.parse(opciones.body)).toEqual({ username: 'docente', password: 'Docente.2026' })
  })

  it('después de entrar vuelve a la pantalla que se quería abrir', async () => {
    mockApi({ 'POST /auth/login': { json: DOCENTE }, ...conSesion(), 'GET /reservas': { json: [] } })
    // RutaProtegida manda al login con la pantalla de origen en `desde`
    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { desde: '/mis-reservas' } }]}>
        <SesionProvider>
          <App />
        </SesionProvider>
      </MemoryRouter>,
    )

    await ingresar('docente', 'Docente.2026')

    // /mis-reservas ya existe (HU-09), así que vuelve a esa pantalla
    expect(await screen.findByRole('heading', { name: 'Mis reservas' })).toBeInTheDocument()
  })

  it('las llamadas siguientes mandan el token', async () => {
    const fetchFalso = mockApi(conSesion())

    mostrar('/buscar', { token: DOCENTE.token })
    await screen.findByRole('heading', { name: 'Buscar aulas' })

    const [url, opciones] = fetchFalso.mock.calls[0]
    expect(url).toBe('/api/auth/me')
    expect(opciones.headers.Authorization).toBe(`Bearer ${DOCENTE.token}`)
    // Sin caché del navegador: los datos dependen de quién está logueado
    expect(opciones.cache).toBe('no-store')
  })

  it('con datos incorrectos muestra el mensaje genérico', async () => {
    mockApi({ 'POST /auth/login': { status: 401, json: { detail: 'Usuario o contraseña incorrectos' } } })
    mostrar('/login')

    await ingresar('docente', 'mal')

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos')
    expect(screen.getByRole('button', { name: 'Ingresar' })).toBeEnabled()
    expect(sessionStorage.getItem('reserva.token')).toBeNull()
  })

  it('con el mail sin verificar ofrece reenviar el mail (HU-15)', async () => {
    mockApi({
      'POST /auth/login': { status: 403, json: { detail: 'Tenés que verificar tu mail antes de iniciar sesión.' } },
    })
    mostrar('/login')

    await ingresar('ana', 'Segura.2026')

    expect(await screen.findByRole('alert')).toHaveTextContent('verificar tu mail')
    expect(screen.getByRole('link', { name: 'Reenviar el mail de verificación' })).toHaveAttribute(
      'href',
      '/verificar-mail',
    )
  })

  it('tiene links a registrarse y a recuperar la contraseña', () => {
    mockApi()
    mostrar('/login')

    expect(screen.getByRole('link', { name: 'Registrate' })).toHaveAttribute('href', '/registro')
    expect(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' })).toHaveAttribute(
      'href',
      '/recuperar-password',
    )
  })
})

describe('cerrar sesión (HU-01)', () => {
  it('Salir cierra la sesión en el backend, borra el token y vuelve al login', async () => {
    const fetchFalso = mockApi(conSesion())
    mostrar('/buscar', { token: DOCENTE.token })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Salir' }))

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(sessionStorage.getItem('reserva.token')).toBeNull()
    expect(fetchFalso.mock.calls.map(([url]) => url)).toContain('/api/auth/logout')
  })

  it('si el backend no responde, la sesión se cierra igual en el navegador', async () => {
    mockApi({ 'GET /auth/me': conSesion()['GET /auth/me'], 'POST /auth/logout': { status: 500 } })
    mostrar('/buscar', { token: DOCENTE.token })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Salir' }))

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(sessionStorage.getItem('reserva.token')).toBeNull()
  })
})

describe('al cambiar de usuario no queda nada del anterior', () => {
  // El backend de prueba: cada login devuelve la sesión del usuario que se pide
  function backendDeDos() {
    let actual = DOCENTE
    return mockApi({
      'POST /auth/login': (cuerpo) => {
        actual = cuerpo.username === 'alumno' ? ALUMNO : DOCENTE
        return { json: actual }
      },
      'GET /auth/me': () => ({ json: { usuario: actual.usuario, permisos: actual.permisos } }),
      'POST /auth/logout': { status: 204 },
      'GET /reservas': { json: [] },
    })
  }

  it.each([
    ['otro usuario', 'alumno', 'Alumno.2026'],
    ['el mismo usuario', 'docente', 'Docente.2026'],
  ])('después de Salir, %s entra a su pantalla de inicio y no a la que estaba abierta', async (_, usuario, password) => {
    backendDeDos()
    mostrar('/mis-reservas', { token: DOCENTE.token })
    const user = userEvent.setup()
    await screen.findByRole('heading', { name: 'Mis reservas' })

    await user.click(screen.getByRole('button', { name: 'Salir' }))
    await screen.findByRole('heading', { name: 'Iniciar sesión' })
    await ingresar(usuario, password)

    expect(await screen.findByRole('heading', { name: 'Buscar aulas' })).toBeInTheDocument()
  })

  it('si la sesión vence en una pantalla, el próximo login va a la pantalla de inicio', async () => {
    let vencida = false
    mockApi({
      'POST /auth/login': () => {
        vencida = false
        return { json: ALUMNO }
      },
      'GET /auth/me': () => ({ json: { usuario: ALUMNO.usuario, permisos: ALUMNO.permisos } }),
      // La primera vez la sesión ya venció en el backend
      'GET /reservas': () => (vencida ? { status: 401, json: { detail: 'Tenés que iniciar sesión' } } : { json: [] }),
      'GET /sedes': { json: [] },
      'GET /equipamiento': { json: [] },
    })
    vencida = true
    mostrar('/mis-reservas', { token: DOCENTE.token })

    await screen.findByRole('heading', { name: 'Iniciar sesión' })
    await ingresar('alumno', 'Alumno.2026')

    expect(await screen.findByRole('heading', { name: 'Buscar aulas' })).toBeInTheDocument()
  })

  it('la búsqueda que quedó guardada no se le muestra al que entra', async () => {
    backendDeDos()
    sessionStorage.setItem('reserva.ultimaBusqueda', 'fecha=2026-12-01&hora_inicio=10%3A00&hora_fin=12%3A00')
    mostrar('/login')

    await ingresar('alumno', 'Alumno.2026')

    await screen.findByRole('heading', { name: 'Buscar aulas' })
    expect(sessionStorage.getItem('reserva.ultimaBusqueda')).toBeNull()
    expect(screen.getByLabelText('Fecha *')).toHaveValue('')
  })
})
