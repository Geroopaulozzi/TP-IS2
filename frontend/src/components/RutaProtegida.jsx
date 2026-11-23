import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'
import Esqueleto from './Esqueleto.jsx'

// Pantallas que necesitan sesión: sin sesión, al login (HU-01).
// Si se abrió un link sin haber entrado, después del login se vuelve a esa pantalla. Si la
// sesión terminó (Salir, o venció), no: quien entre después arranca en su pantalla de inicio.
export default function RutaProtegida() {
  const { usuario, cargando, terminada } = useSesion()
  const location = useLocation()

  if (cargando) return <Esqueleto />
  if (!usuario) {
    return <Navigate to="/login" replace state={terminada ? undefined : { desde: location.pathname }} />
  }
  // Con `key`, si cambia el usuario las pantallas se arman de nuevo, sin datos del anterior
  return <Outlet key={usuario.id} />
}
