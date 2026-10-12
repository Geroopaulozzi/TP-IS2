import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiFetch, getHealth } from '../src/services/api.js'

// Reemplaza fetch por uno falso que devuelve la respuesta indicada
function mockFetch({ status = 200, json } = {}) {
  const fetchFalso = vi.fn().mockResolvedValue(
    new Response(json === undefined ? null : JSON.stringify(json), { status }),
  )
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('apiFetch', () => {
  it('llama al backend con el prefijo /api y devuelve el JSON', async () => {
    const fetchFalso = mockFetch({ json: { status: 'ok' } })

    const data = await apiFetch('/health')

    expect(data).toEqual({ status: 'ok' })
    expect(fetchFalso).toHaveBeenCalledWith('/api/health', expect.objectContaining({ method: 'GET' }))
  })

  it('manda el body como JSON con su Content-Type', async () => {
    const fetchFalso = mockFetch({ status: 201, json: { id: 1 } })

    await apiFetch('/reservas', { method: 'POST', body: { espacio_id: 3 } })

    const [, opciones] = fetchFalso.mock.calls[0]
    expect(opciones.method).toBe('POST')
    expect(opciones.headers['Content-Type']).toBe('application/json')
    expect(opciones.body).toBe(JSON.stringify({ espacio_id: 3 }))
  })

  it('no manda Content-Type si no hay body', async () => {
    const fetchFalso = mockFetch({ json: [] })

    await apiFetch('/espacios')

    const [, opciones] = fetchFalso.mock.calls[0]
    expect(opciones.headers['Content-Type']).toBeUndefined()
    expect(opciones.body).toBeUndefined()
  })

  it('devuelve null si el backend responde 204 sin contenido', async () => {
    mockFetch({ status: 204 })

    await expect(apiFetch('/reservas/1', { method: 'DELETE' })).resolves.toBeNull()
  })

  it('tira ApiError con el status y el mensaje que manda FastAPI', async () => {
    mockFetch({ status: 401, json: { detail: 'Usuario o contraseña incorrectos' } })

    const error = await apiFetch('/login').catch((e) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(401)
    expect(error.message).toBe('Usuario o contraseña incorrectos')
  })

  it('tira ApiError con un mensaje genérico si el error no trae detalle', async () => {
    mockFetch({ status: 500 })

    const error = await apiFetch('/espacios').catch((e) => e)

    expect(error.status).toBe(500)
    expect(error.message).toBe('Error 500')
  })

  it('tira ApiError con status 0 si el backend no está levantado', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await apiFetch('/health').catch((e) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(0)
    expect(error.message).toBe('No se pudo conectar con el servidor')
  })
})

describe('getHealth', () => {
  it('consulta /health del backend', async () => {
    const fetchFalso = mockFetch({ json: { status: 'ok' } })

    await expect(getHealth()).resolves.toEqual({ status: 'ok' })
    expect(fetchFalso.mock.calls[0][0]).toBe('/api/health')
  })
})
