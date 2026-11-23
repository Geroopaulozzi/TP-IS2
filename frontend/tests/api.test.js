import { afterEach, describe, expect, it, vi } from 'vitest'

import * as api from '../src/services/api.js'
import { ApiError, apiFetch } from '../src/services/api.js'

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

describe('token de la sesión', () => {
  it('si hay token lo manda en el header Authorization', async () => {
    const fetchFalso = mockFetch({ json: [] })
    api.setToken('abc')

    await apiFetch('/espacios')

    expect(fetchFalso.mock.calls[0][1].headers.Authorization).toBe('Bearer abc')
    api.borrarToken()
  })

  it('sin token no manda Authorization', async () => {
    const fetchFalso = mockFetch({ json: [] })

    await apiFetch('/espacios')

    expect(fetchFalso.mock.calls[0][1].headers.Authorization).toBeUndefined()
  })

  it('si el backend rechaza el token, lo borra y avisa que se perdió la sesión', async () => {
    mockFetch({ status: 401, json: { detail: 'Tenés que iniciar sesión' } })
    api.setToken('vencido')
    const avisos = []
    api.onSesionPerdida(() => avisos.push('perdida'))

    await apiFetch('/espacios').catch(() => {})

    expect(api.getToken()).toBeNull()
    expect(avisos).toEqual(['perdida'])
  })

  it('funciona aunque el navegador bloquee sessionStorage', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => { throw new Error('bloqueado') },
      setItem: () => { throw new Error('bloqueado') },
      removeItem: () => { throw new Error('bloqueado') },
    })

    expect(() => api.setToken('abc')).not.toThrow()
    expect(api.getToken()).toBeNull()
    expect(() => api.borrarToken()).not.toThrow()
  })
})

describe('endpoints', () => {
  it.each([
    ['login', () => api.login('docente', 'Docente.2026'), 'POST', '/api/auth/login', { username: 'docente', password: 'Docente.2026' }],
    ['logout', () => api.logout(), 'POST', '/api/auth/logout', undefined],
    ['getSesion', () => api.getSesion(), 'GET', '/api/auth/me', undefined],
    ['registrar', () => api.registrar({ username: 'ana' }), 'POST', '/api/auth/registro', { username: 'ana' }],
    ['verificarMail', () => api.verificarMail('t'), 'POST', '/api/auth/verificar-mail', { token: 't' }],
    ['reenviarVerificacion', () => api.reenviarVerificacion('a@b.c'), 'POST', '/api/auth/reenviar-verificacion', { email: 'a@b.c' }],
    ['recuperarPassword', () => api.recuperarPassword('a@b.c'), 'POST', '/api/auth/recuperar-password', { email: 'a@b.c' }],
    ['getSedes', () => api.getSedes(), 'GET', '/api/sedes', undefined],
    ['getEquipamiento', () => api.getEquipamiento(), 'GET', '/api/equipamiento', undefined],
    ['restablecerPassword', () => api.restablecerPassword('t', 'X.y12345'), 'POST', '/api/auth/restablecer-password', { token: 't', password: 'X.y12345' }],
  ])('%s llama a %s', async (_, llamar, metodo, url, body) => {
    const fetchFalso = mockFetch({ json: {} })

    await llamar()

    const [urlLlamada, opciones] = fetchFalso.mock.calls[0]
    expect(urlLlamada).toBe(url)
    expect(opciones.method).toBe(metodo)
    expect(opciones.body && JSON.parse(opciones.body)).toEqual(body)
  })
})

describe('buscarEspacios', () => {
  it('arma los parámetros: repite equipamiento y omite los filtros vacíos', async () => {
    const fetchFalso = mockFetch({ json: [] })

    await api.buscarEspacios({
      fecha: '2026-11-03',
      hora_inicio: '10:00',
      hora_fin: '12:00',
      capacidad_min: '',
      sede_id: '2',
      tipo: null,
      equipamiento: ['1', '2'],
    })

    expect(fetchFalso.mock.calls[0][0]).toBe(
      '/api/espacios/disponibles?fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00&sede_id=2&equipamiento=1&equipamiento=2',
    )
  })
})
