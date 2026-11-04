import { NavLink, Outlet, useNavigate } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'
import { NOMBRE_ROL } from '../services/roles.js'

// Estructura común a todas las pantallas: barra superior y contenido.
// Sin sesión la barra solo muestra la marca (login, registro, recuperar contraseña).
export default function Layout() {
  const { usuario, permisos, cerrarSesion } = useSesion()
  const navigate = useNavigate()

  async function salir() {
    await cerrarSesion()
    navigate('/login')
  }

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <NavLink to="/" className="brand">Reserva</NavLink>
          {usuario && (
            <>
              <nav className="nav">
                <NavLink to="/buscar">Buscar aulas</NavLink>
                <NavLink to="/mis-reservas">Mis reservas</NavLink>
                {permisos?.gestiona_usuarios && <NavLink to="/usuarios">Usuarios</NavLink>}
              </nav>
              <div className="usuario">
                <span>
                  {usuario.nombre} <span className="rol">· {NOMBRE_ROL[usuario.rol]}</span>
                </span>
                <button type="button" className="btn-salir" onClick={salir}>Salir</button>
              </div>
            </>
          )}
        </div>
      </header>
      <main className="container page">
        <Outlet />
      </main>
    </>
  )
}
