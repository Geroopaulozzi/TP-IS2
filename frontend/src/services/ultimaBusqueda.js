// Última búsqueda (los parámetros de /buscar?...), para no perder los filtros al ir a
// reservar o al volver desde la barra. Va en sessionStorage: dura mientras la pestaña esté
// abierta y se borra al cerrar sesión. Si el navegador lo bloquea, simplemente no se recuerda.
const CLAVE = 'reserva.ultimaBusqueda'

export function guardarUltimaBusqueda(params) {
  try {
    sessionStorage.setItem(CLAVE, params)
  } catch {
    // sin sessionStorage no se recuerda
  }
}

export function leerUltimaBusqueda() {
  try {
    return sessionStorage.getItem(CLAVE)
  } catch {
    return null
  }
}

export function borrarUltimaBusqueda() {
  try {
    sessionStorage.removeItem(CLAVE)
  } catch {
    // nada que borrar
  }
}
