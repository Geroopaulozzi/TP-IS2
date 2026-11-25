// Cliente para hablar con el backend. Todas las pantallas llaman a la API por acá.
// Las rutas empiezan con /api y el proxy de Vite las manda a http://localhost:8010.

import { aParams } from './urls.js'

const BASE_URL = '/api'
const CLAVE_TOKEN = 'reserva.token'

// Códigos de respuesta del backend que la app trata de forma especial
export const HTTP = {
  SIN_CONEXION: 0, // no es de HTTP: lo usa ApiError cuando el backend no responde
  SIN_CONTENIDO: 204,
  NO_AUTENTICADO: 401,
  PROHIBIDO: 403,
  CONFLICTO: 409,
}

export class ApiError extends Error {
  constructor(status, detail) {
    super(typeof detail === 'string' ? detail : `Error ${status}`)
    this.status = status
    this.detail = detail
  }
}

// Token de la sesión. Va en sessionStorage, que es de cada pestaña: sigue al recargar la página,
// pero cada pestaña tiene su propia sesión (se pueden tener dos usuarios en dos pestañas) y al
// cerrar la pestaña se cierra la sesión, que conviene en computadoras compartidas.
// El navegador puede bloquear el almacenamiento (modo privado estricto): en ese caso no se recuerda.
export function getToken() {
  try {
    return sessionStorage.getItem(CLAVE_TOKEN)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    sessionStorage.setItem(CLAVE_TOKEN, token)
  } catch {
    // sin sessionStorage la sesión dura hasta recargar
  }
}

export function borrarToken() {
  try {
    sessionStorage.removeItem(CLAVE_TOKEN)
  } catch {
    // nada que borrar
  }
}

// La sesión (src/context/SesionContext.jsx) se entera por acá cuando el backend
// rechaza el token (venció o se cerró en otro lado) y vuelve al login.
let alPerderSesion = () => {}

export function onSesionPerdida(callback) {
  alPerderSesion = callback
}

export async function apiFetch(path, { method = 'GET', body, headers = {} } = {}) {
  const token = getToken()
  let response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      // Nunca respuestas guardadas por el navegador: los datos dependen de quién está logueado
      cache: 'no-store',
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(HTTP.SIN_CONEXION, 'No se pudo conectar con el servidor')
  }

  const data = response.status === HTTP.SIN_CONTENIDO ? null : await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === HTTP.NO_AUTENTICADO && token) {
      borrarToken()
      alPerderSesion()
    }
    // FastAPI devuelve los errores como { "detail": ... }
    throw new ApiError(response.status, data?.detail ?? `Error ${response.status}`)
  }
  return data
}

// Sesión (HU-01, HU-02)

export function login(username, password) {
  return apiFetch('/auth/login', { method: 'POST', body: { username, password } })
}

export function logout() {
  return apiFetch('/auth/logout', { method: 'POST' })
}

export function getSesion() {
  return apiFetch('/auth/me')
}

// Registro y verificación del mail (HU-15)

export function registrar(datos) {
  return apiFetch('/auth/registro', { method: 'POST', body: datos })
}

export function verificarMail(token) {
  return apiFetch('/auth/verificar-mail', { method: 'POST', body: { token } })
}

export function reenviarVerificacion(email) {
  return apiFetch('/auth/reenviar-verificacion', { method: 'POST', body: { email } })
}

// Recuperar la contraseña (HU-16)

export function recuperarPassword(email) {
  return apiFetch('/auth/recuperar-password', { method: 'POST', body: { email } })
}

export function restablecerPassword(token, password) {
  return apiFetch('/auth/restablecer-password', { method: 'POST', body: { token, password } })
}

// Búsqueda (HU-03, HU-04)

// filtros: { fecha, hora_inicio, hora_fin, capacidad_min?, sede_id?, tipo?, equipamiento?: [ids] }
export function buscarEspacios(filtros) {
  return apiFetch(`/espacios/disponibles?${aParams(filtros)}`)
}

export function getSedes() {
  return apiFetch('/sedes')
}

export function getEquipamiento() {
  return apiFetch('/equipamiento')
}

export function getEspacio(id) {
  return apiFetch(`/espacios/${id}`)
}

// Reservas (HU-06)

// datos: { espacio_id, fecha, hora_inicio, hora_fin, motivo, catedra? }
export function crearReserva(datos) {
  return apiFetch('/reservas', { method: 'POST', body: datos })
}

// Mis reservas (HU-09)

export function getMisReservas() {
  return apiFetch('/reservas')
}

// Cancelar una reserva (HU-10)

export function cancelarReserva(id) {
  return apiFetch(`/reservas/${id}/cancelar`, { method: 'POST' })
}

// Usuarios: solo el administrador (HU-15)

export function getUsuarios() {
  return apiFetch('/usuarios')
}

export function cambiarRol(id, rol) {
  return apiFetch(`/usuarios/${id}/rol`, { method: 'PATCH', body: { rol } })
}

// Modificar una reserva (HU-11)

export function getReserva(id) {
  return apiFetch(`/reservas/${id}`)
}

// cambios: { fecha, hora_inicio, hora_fin, motivo, catedra? }
export function modificarReserva(id, cambios) {
  return apiFetch(`/reservas/${id}`, { method: 'PUT', body: cambios })
}

// Reservas periódicas (HU-12)

// datos: los de crearReserva más `hasta` (fecha de fin, inclusive)
export function crearReservasPeriodicas(datos) {
  return apiFetch('/reservas/periodicas', { method: 'POST', body: datos })
}

export function cancelarSerie(serieId) {
  return apiFetch(`/reservas/series/${serieId}/cancelar`, { method: 'POST' })
}

// Espacios: alta y modificación, solo el administrador. No hay baja.

export function getEspacios() {
  return apiFetch('/espacios')
}

// datos: { nombre, tipo, capacidad, sede_id, equipamiento_ids: [ids] }
export function crearEspacio(datos) {
  return apiFetch('/espacios', { method: 'POST', body: datos })
}

export function modificarEspacio(id, datos) {
  return apiFetch(`/espacios/${id}`, { method: 'PUT', body: datos })
}
