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
  // true después de Salir o de perder la sesión: el próximo login arranca de cero, sin
  // volver a la pantalla que tenía abierta el usuario anterior (ver RutaProtegida)
  const [terminada, setTerminada] = useState(false)

  // Lo que queda de un usuario en este navegador, para que el siguiente no lo vea
  function olvidarUsuario() {
    borrarUltimaBusqueda()
    setTerminada(true)
    setSesion(null)
  }

  useEffect(() => {
    api.onSesionPerdida(olvidarUsuario)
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
    borrarUltimaBusqueda()
    setSesion({ usuario, permisos })
    setTerminada(false)
  }

  async function cerrarSesion() {
    try {
      await api.logout()
    } catch {
      // aunque el backend no responda, en este navegador la sesión se cierra igual
    } finally {
      api.borrarToken()
      // La próxima persona que use la compu no ve la búsqueda ni las pantallas de la anterior
      olvidarUsuario()
    }
  }

  const valor = {
    usuario: sesion?.usuario ?? null,
    permisos: sesion?.permisos ?? null,
    cargando,
    terminada,
    iniciarSesion,
    cerrarSesion,
  }
  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>
}

export function useSesion() {
  return useContext(SesionContext)
}
