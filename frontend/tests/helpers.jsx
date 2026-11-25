import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, vi } from 'vitest'

import App from '../src/App.jsx'
import { SesionProvider } from '../src/context/SesionContext.jsx'

export const DOCENTE = {
  token: 'token-docente',
  usuario: { id: 1, username: 'docente', nombre: 'Laura Gómez', email: 'docente@reserva.local', rol: 'docente' },
  permisos: { tipos_reservables: ['aula', 'laboratorio'], hace_reservas: true, reservas_periodicas: true, ve_todas_las_reservas: false, requiere_catedra: true, gestiona_usuarios: false },
}

// Simula el backend. `rutas` es { 'POST /auth/login': respuesta }, donde la respuesta es
// { status, json } o una función que recibe el body y devuelve { status, json }.
// La ruta se busca primero con sus parámetros (?fecha=...) y si no, sin ellos.
// Lo que no está en `rutas` responde 404. Devuelve el fetch falso para revisar las llamadas.
export function mockApi(rutas = {}) {
  const fetchFalso = vi.fn(async (url, { method, body }) => {
    const clave = `${method} ${url.replace(/^\/api/, '')}`
    let respuesta = rutas[clave] ?? rutas[clave.split('?')[0]] ?? { status: 404, json: { detail: 'Not Found' } }
    if (typeof respuesta === 'function') respuesta = respuesta(body && JSON.parse(body))
    const { status = 200, json } = respuesta
    return new Response(json === undefined ? null : JSON.stringify(json), { status })
  })
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

// Muestra la app completa en la ruta indicada. Con `token`, arranca con esa sesión guardada.
export function mostrar(ruta, { token } = {}) {
  if (token) sessionStorage.setItem('reserva.token', token)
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

export const ALUMNO = {
  token: 'token-alumno',
  usuario: { id: 2, username: 'alumno', nombre: 'Martín Pérez', email: 'alumno@reserva.local', rol: 'alumno' },
  permisos: { tipos_reservables: ['espacio_lectura', 'sala_estudio'], hace_reservas: true, reservas_periodicas: false, ve_todas_las_reservas: false, requiere_catedra: false, gestiona_usuarios: false },
}

export const ADMIN = {
  token: 'token-admin',
  usuario: { id: 4, username: 'admin', nombre: 'Administración', email: 'admin@reserva.local', rol: 'admin' },
  permisos: {
    tipos_reservables: [],
    hace_reservas: false,
    reservas_periodicas: false,
    ve_todas_las_reservas: true,
    requiere_catedra: false,
    gestiona_usuarios: true,
    gestiona_espacios: true,
  },
}

// Parámetros de la última llamada a una ruta, para revisar qué se le mandó al backend
export function parametrosDe(fetchFalso, ruta) {
  const llamada = fetchFalso.mock.calls.filter(([url]) => url.startsWith(`/api${ruta}`)).at(-1)
  return llamada && new URL(llamada[0], 'http://x').searchParams
}

// --- Espacios de prueba, como los manda la API ---

export const AULA_101 = {
  id: 1,
  nombre: 'Aula 101',
  tipo: 'aula',
  capacidad: 40,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [{ id: 2, nombre: 'Proyector' }],
}

export const LAB_1 = {
  id: 5,
  nombre: 'Laboratorio de Computación 1',
  tipo: 'laboratorio',
  capacidad: 30,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [{ id: 1, nombre: 'PCs' }, { id: 2, nombre: 'Proyector' }],
}

export const SALA_A = {
  id: 7,
  nombre: 'Sala de estudio A',
  tipo: 'sala_estudio',
  capacidad: 8,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [],
}

// Para los tests que dependen del día: "hoy" es el lunes 2/11/2026 a las 9:00.
// Se llama una vez, al principio del archivo. Solo se falsea la fecha, no los timers.
export function usarHoraFija() {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 2, 9, 0))
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}
