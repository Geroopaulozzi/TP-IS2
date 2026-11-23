import { Navigate, Outlet } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'
import { pantallaInicio } from '../services/roles.js'

// Pantallas que solo tienen sentido con un permiso (por ejemplo buscar y reservar, que el
// admin no usa). Sin el permiso, a la pantalla de inicio del rol. Va dentro de <RutaProtegida>.
export default function SoloConPermiso({ permiso }) {
  const { permisos } = useSesion()
  if (!permisos?.[permiso]) return <Navigate to={pantallaInicio(permisos)} replace />
  return <Outlet />
}
