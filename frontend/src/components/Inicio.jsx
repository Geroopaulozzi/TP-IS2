import { Navigate } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'
import { pantallaInicio } from '../services/roles.js'

// La ruta "/": a la pantalla de inicio del rol (HU-01)
export default function Inicio() {
  const { permisos } = useSesion()
  return <Navigate to={pantallaInicio(permisos)} replace />
}
