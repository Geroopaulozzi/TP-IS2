import { createContext, useContext, useEffect, useState } from 'react'

import * as api from '../services/api.js'
import { borrarUltimaBusqueda } from '../services/ultimaBusqueda.js'

const SesionContext = createContext(null)

// Guarda quién está logueado y sus permisos, y los comparte con todas las pantallas.
// Uso: const { usuario, permisos, iniciarSesion, cerrarSesion } = useSesion()
export function SesionProvider({ children }) {
  // { usuario, permisos } o null si no hay sesión
  const [sesion, setSesion] = useState(null)
  // Si hay un token guardado, hasta confirmarlo con el backend no se sabe si hay sesión
  const [cargando, setCargando] = useState(() => Boolean(api.getToken()))

  useEffect(() => {
    api.onSesionPerdida(() => {
      borrarUltimaBusqueda()
      setSesion(null)
    })
    if (!api.getToken()) return
    api
      .getSesion()
      .then(setSesion)
      // Si el token no sirve, apiFetch ya lo borró; si el backend no responde, se pide login
      .catch(() => setSesion(null))
      .finally(() => setCargando(false))
  }, [])

  async function iniciarSesion(username, password) {
    const { token, usuario, permisos } = await api.login(username, password)
    api.setToken(token)
    setSesion({ usuario, permisos })
  }

  async function cerrarSesion() {
    try {
      await api.logout()
    } catch {
      // aunque el backend no responda, en este navegador la sesión se cierra igual
    } finally {
      api.borrarToken()
      // La próxima persona que use la compu no ve la búsqueda de la anterior
      borrarUltimaBusqueda()
      setSesion(null)
    }
  }

  const valor = {
    usuario: sesion?.usuario ?? null,
    permisos: sesion?.permisos ?? null,
    cargando,
    iniciarSesion,
    cerrarSesion,
  }
  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>
}

export function useSesion() {
  return useContext(SesionContext)
}
