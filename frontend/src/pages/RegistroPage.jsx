import { useState } from 'react'
import { Link } from 'react-router-dom'

import Campo from '../components/Campo.jsx'
import PanelBienvenida from '../components/PanelBienvenida.jsx'
import CamposPasswordNueva from '../components/CamposPasswordNueva.jsx'
import { registrar } from '../services/api.js'
import { errorPasswordNueva } from '../services/password.js'

const VACIO = { nombre: '', username: '', email: '', password: '', repetir: '' }

export default function RegistroPage() {
  const [datos, setDatos] = useState(VACIO)
  const [error, setError] = useState(null)
  const [listo, setListo] = useState(null)
  const [enviando, setEnviando] = useState(false)

  function cambiar(evento) {
    setDatos({ ...datos, [evento.target.name]: evento.target.value })
  }

  async function enviar(evento) {
    evento.preventDefault()
    setError(null)
    const errorPassword = errorPasswordNueva(datos.password, datos.repetir)
    if (errorPassword) {
      setError(errorPassword)
      return
    }
    setEnviando(true)
    try {
      const { repetir: _, ...cuenta } = datos
      const { mensaje } = await registrar(cuenta)
      setListo(mensaje)
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(false)
    }
  }

  if (listo) {
    return (
      <div className="auth">
        <h1>Revisá tu mail</h1>
        <div className="card">
          <p className="alert alert-ok" role="status">{listo}</p>
          <p>Abrí el link del mail para activar la cuenta. Después vas a poder iniciar sesión.</p>
          <Link to="/login" className="btn btn-block">Ir al login</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="acceso">
      <PanelBienvenida />
      <div className="auth">
        <h1>Crear cuenta</h1>
        <form className="card" onSubmit={enviar}>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <Campo id="nombre" label="Nombre y apellido">
            <input id="nombre" name="nombre" autoComplete="name" value={datos.nombre} onChange={cambiar} required />
          </Campo>
          <Campo id="username" label="Usuario">
            <input id="username" name="username" autoComplete="username" value={datos.username} onChange={cambiar} required />
            <small className="muted">Letras, números, punto, guion o guion bajo.</small>
          </Campo>
          <Campo id="email" label="Mail">
            <input id="email" name="email" type="email" autoComplete="email" value={datos.email} onChange={cambiar} required />
          </Campo>
          <CamposPasswordNueva
            label="Contraseña"
            password={datos.password}
            repetir={datos.repetir}
            onCambiar={(campo, valor) => setDatos({ ...datos, [campo]: valor })}
          />
          <p className="muted">Las cuentas nuevas son de alumno. Si sos docente, pedile al administrador que te cambie el rol.</p>
          <button type="submit" className="btn btn-block" disabled={enviando}>
            {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>
        </form>
        <p className="links">
          <span>
            ¿Ya tenés cuenta? <Link to="/login">Iniciá sesión</Link>
          </span>
        </p>
      </div>
    </div>
  )
}
