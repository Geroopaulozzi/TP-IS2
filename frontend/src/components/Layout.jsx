import { Building2, CalendarDays, CalendarCheck, LogOut, Search, Users } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'

import { AvisosProvider } from '../context/AvisosContext.jsx'
import { useSesion } from '../context/SesionContext.jsx'
import { NOMBRE_ROL, nombreReservas } from '../services/roles.js'
import Avatar from './Avatar.jsx'

// Estructura común a todas las pantallas: barra superior, contenido y notificaciones.
// Con sesión, la navegación va en pestañas abajo en el celular y en la barra en PC.
// Sin sesión (login, registro, recuperar contraseña) la barra solo muestra la marca.
export default function Layout() {
  const { usuario, permisos, cerrarSesion } = useSesion()
  const navigate = useNavigate()

  async function salir() {
    await cerrarSesion()
    // replace: con "atrás" no se vuelve a la pantalla del usuario que salió
    navigate('/login', { replace: true })
  }

  return (
    <AvisosProvider>
      <header className="topbar">
        <div className="container topbar-inner">
          <NavLink to="/" className="brand">
            <CalendarCheck size={24} className="icono" aria-hidden="true" />
            Reserva
          </NavLink>
          {usuario && (
            <>
              <nav className="nav" aria-label="Secciones">
                {permisos?.hace_reservas && (
                  <NavLink to="/buscar">
                    <Search size={22} className="icono" aria-hidden="true" />
                    Buscar aulas
                  </NavLink>
                )}
                <NavLink to="/mis-reservas">
                  <CalendarDays size={22} className="icono" aria-hidden="true" />
                  {nombreReservas(permisos)}
                </NavLink>
                {permisos?.gestiona_usuarios && (
                  <NavLink to="/usuarios">
                    <Users size={22} className="icono" aria-hidden="true" />
                    Usuarios
                  </NavLink>
                )}
                {permisos?.gestiona_espacios && (
                  <NavLink to="/espacios">
                    <Building2 size={22} className="icono" aria-hidden="true" />
                    Espacios
                  </NavLink>
                )}
              </nav>
              <div className="usuario">
                <span className="usuario-datos">
                  {usuario.nombre}
                  <span className="rol">{NOMBRE_ROL[usuario.rol]}</span>
                </span>
                <Avatar nombre={usuario.nombre} />
                <button type="button" className="btn-salir" onClick={salir} aria-label="Salir">
                  <LogOut size={18} aria-hidden="true" />
                  <span>Salir</span>
                </button>
              </div>
            </>
          )}
        </div>
      </header>
      <main className={`container page${usuario ? '' : ' page-sin-pestanas'}`}>
        <Outlet />
      </main>
    </AvisosProvider>
  )
}
