import { ShieldAlert, UserSearch } from 'lucide-react'
import { useEffect, useState } from 'react'

import Avatar from '../components/Avatar.jsx'
import Esqueleto from '../components/Esqueleto.jsx'
import EstadoVacio from '../components/EstadoVacio.jsx'
import { useAvisos } from '../context/AvisosContext.jsx'
import { useSesion } from '../context/SesionContext.jsx'
import { cambiarRol, getUsuarios } from '../services/api.js'
import { NOMBRE_ROL } from '../services/roles.js'

// Gestión de usuarios del administrador: asignar el rol a las cuentas nuevas,
// que se registran como alumno (HU-15)
export default function UsuariosPage() {
  const { usuario: yo, permisos } = useSesion()
  const [usuarios, setUsuarios] = useState(null)
  const [error, setError] = useState(null)
  const [filtro, setFiltro] = useState('')
  const [guardando, setGuardando] = useState(null)
  const avisar = useAvisos()
  const puede = Boolean(permisos?.gestiona_usuarios)

  useEffect(() => {
    if (!puede) return
    getUsuarios().then(setUsuarios).catch((e) => setError(e.message))
  }, [puede])

  if (!puede) {
    return (
      <>
        <h1>Usuarios</h1>
        <EstadoVacio icono={ShieldAlert} titulo="Sin acceso">
          <span role="alert">Esta pantalla es solo para el administrador.</span>
        </EstadoVacio>
      </>
    )
  }

  async function cambiar(usuario, rol) {
    setGuardando(usuario.id)
    try {
      const actualizado = await cambiarRol(usuario.id, rol)
      setUsuarios(usuarios.map((u) => (u.id === actualizado.id ? actualizado : u)))
      avisar({ ok: true, texto: `${actualizado.nombre} ahora es ${NOMBRE_ROL[actualizado.rol]}.` })
    } catch (e) {
      // El selector vuelve solo al rol anterior, porque la lista no cambió
      avisar({ ok: false, texto: e.message })
    } finally {
      setGuardando(null)
    }
  }

  const texto = filtro.trim().toLowerCase()
  const visibles = (usuarios ?? []).filter((u) =>
    [u.nombre, u.username, u.email].some((campo) => campo.toLowerCase().includes(texto)),
  )

  return (
    <>
      <h1>Usuarios</h1>
      <p className="muted">
        Las cuentas nuevas se registran como alumno. Acá se les asigna el rol de docente o de centro
        de estudiantes.
      </p>

      {error && <p className="alert alert-error" role="alert">{error}</p>}

      {!usuarios && !error && <Esqueleto texto="Cargando usuarios…" tarjetas={3} />}
      {usuarios && (
        <>
          <div className="field">
            <label htmlFor="filtro">Buscar por nombre, usuario o mail</label>
            <input id="filtro" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
          </div>

          {visibles.length === 0 && (
            <EstadoVacio icono={UserSearch}>Ningún usuario coincide con la búsqueda.</EstadoVacio>
          )}
          <ul className="usuarios">
            {visibles.map((u) => (
              <li key={u.id} className="card usuario-fila">
                <div className="usuario-persona">
                  <Avatar nombre={u.nombre} />
                  <div>
                    <strong>{u.nombre}</strong>
                    {u.id === yo.id && <span className="muted"> (vos)</span>}
                    <div className="muted">{u.username} · {u.email}</div>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor={`rol-${u.id}`} className="sr-only">Rol de {u.nombre}</label>
                  <select
                    id={`rol-${u.id}`}
                    value={u.rol}
                    onChange={(e) => cambiar(u, e.target.value)}
                    // El admin no se cambia su propio rol: podría quedarse sin acceso a esta pantalla
                    disabled={u.id === yo.id || guardando === u.id}
                  >
                    {Object.entries(NOMBRE_ROL).map(([valor, nombre]) => (
                      <option key={valor} value={valor}>{nombre}</option>
                    ))}
                  </select>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
