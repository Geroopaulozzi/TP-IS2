import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'

import App from '../src/App.jsx'
import { SesionProvider } from '../src/context/SesionContext.jsx'

export const DOCENTE = {
  token: 'token-docente',
  usuario: { id: 1, username: 'docente', nombre: 'Laura Gómez', email: 'docente@reserva.local', rol: 'docente' },
  permisos: { tipos_reservables: ['aula', 'laboratorio'], reservas_periodicas: true, ve_todas_las_reservas: false },
}

// Simula el backend. `rutas` es { 'POST /auth/login': respuesta }, donde la respuesta es
// { status, json } o una función que recibe el body y devuelve { status, json }.
// Lo que no está en `rutas` responde 404. Devuelve el fetch falso para revisar las llamadas.
export function mockApi(rutas = {}) {
  const fetchFalso = vi.fn(async (url, { method, body }) => {
    const clave = `${method} ${url.replace(/^\/api/, '')}`
    let respuesta = rutas[clave] ?? { status: 404, json: { detail: 'Not Found' } }
    if (typeof respuesta === 'function') respuesta = respuesta(body && JSON.parse(body))
    const { status = 200, json } = respuesta
    return new Response(json === undefined ? null : JSON.stringify(json), { status })
  })
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

// Muestra la app completa en la ruta indicada. Con `token`, arranca con esa sesión guardada.
export function mostrar(ruta, { token } = {}) {
  if (token) localStorage.setItem('reserva.token', token)
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider>
        <App />
      </SesionProvider>
    </MemoryRouter>,
  )
}

// Rutas del backend para un usuario ya logueado
export function conSesion(sesion = DOCENTE) {
  return {
    'GET /auth/me': { json: { usuario: sesion.usuario, permisos: sesion.permisos } },
    'POST /auth/logout': { status: 204 },
  }
}
