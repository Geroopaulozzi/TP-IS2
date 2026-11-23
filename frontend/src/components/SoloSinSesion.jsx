import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'
import { pantallaInicio } from '../services/roles.js'
import Esqueleto from './Esqueleto.jsx'

// Login y registro: con sesión no tienen sentido. Al iniciar sesión, este componente
// es el que redirige: a la pantalla que se quería abrir o a la de inicio del rol (HU-01).
export default function SoloSinSesion() {
  const { usuario, permisos, cargando } = useSesion()
  const location = useLocation()

  if (cargando) return <Esqueleto />
  if (usuario) return <Navigate to={location.state?.desde ?? pantallaInicio(permisos)} replace />
  return <Outlet />
}
