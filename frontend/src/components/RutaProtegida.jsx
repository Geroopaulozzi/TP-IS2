import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'
import Esqueleto from './Esqueleto.jsx'

// Pantallas que necesitan sesión: sin sesión, al login (HU-01).
// Después de entrar se vuelve a la pantalla que se quería abrir.
export default function RutaProtegida() {
  const { usuario, cargando } = useSesion()
  const location = useLocation()

  if (cargando) return <Esqueleto />
  if (!usuario) return <Navigate to="/login" replace state={{ desde: location.pathname }} />
  return <Outlet />
}
