import { describe, expect, it } from 'vitest'

import config from '../vite.config.js'

const proxyApi = config.server.proxy['/api']

describe('proxy al backend', () => {
  it('apunta al backend en el puerto 8010', () => {
    // Si este test falla en tu compu, fijate si tenés definida la variable BACKEND_URL
    expect(proxyApi.target).toBe(process.env.BACKEND_URL ?? 'http://localhost:8010')
  })

  it('saca el prefijo /api antes de mandar la petición al backend', () => {
    expect(proxyApi.rewrite('/api/health')).toBe('/health')
    expect(proxyApi.rewrite('/api/espacios?capacidad_min=30')).toBe('/espacios?capacidad_min=30')
  })

  it('no toca un /api que no esté al principio', () => {
    expect(proxyApi.rewrite('/api/docs/api')).toBe('/docs/api')
  })
})
