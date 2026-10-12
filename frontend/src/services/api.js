// Cliente para hablar con el backend. Todas las pantallas llaman a la API por acá.
// Las rutas empiezan con /api y el proxy de Vite las manda a http://localhost:8010.

const BASE_URL = '/api'

export class ApiError extends Error {
  constructor(status, detail) {
    super(typeof detail === 'string' ? detail : `Error ${status}`)
    this.status = status
    this.detail = detail
  }
}

export async function apiFetch(path, { method = 'GET', body, headers = {} } = {}) {
  // S2-05: acá se agrega el header Authorization con el token de la sesión
  let response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    // FastAPI devuelve los errores como { "detail": ... }
    throw new ApiError(response.status, data?.detail ?? `Error ${response.status}`)
  }
  return data
}

export function getHealth() {
  return apiFetch('/health')
}
