import { NavLink, Outlet } from 'react-router-dom'

// Estructura común a todas las pantallas: barra superior y contenido.
export default function Layout() {
  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <NavLink to="/" className="brand">Reserva</NavLink>
          <nav className="nav">
            <NavLink to="/buscar">Buscar aulas</NavLink>
            <NavLink to="/login">Iniciar sesión</NavLink>
          </nav>
        </div>
      </header>
      <main className="container page">
        <Outlet />
      </main>
    </>
  )
}
