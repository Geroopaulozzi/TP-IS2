import { useState } from 'react'
import { Link } from 'react-router-dom'

import ReglasPassword from '../components/ReglasPassword.jsx'
import { registrar } from '../services/api.js'
import { cumpleReglas } from '../services/password.js'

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
    if (!cumpleReglas(datos.password)) {
      setError('La contraseña no cumple los requisitos.')
      return
    }
    if (datos.password !== datos.repetir) {
      setError('Las contraseñas no coinciden.')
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
    <div className="auth">
      <h1>Crear cuenta</h1>
      <form className="card" onSubmit={enviar}>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <div className="field">
          <label htmlFor="nombre">Nombre y apellido</label>
          <input id="nombre" name="nombre" autoComplete="name" value={datos.nombre} onChange={cambiar} required />
        </div>
        <div className="field">
          <label htmlFor="username">Usuario</label>
          <input id="username" name="username" autoComplete="username" value={datos.username} onChange={cambiar} required />
          <small className="muted">Letras, números, punto, guion o guion bajo.</small>
        </div>
        <div className="field">
          <label htmlFor="email">Mail</label>
          <input id="email" name="email" type="email" autoComplete="email" value={datos.email} onChange={cambiar} required />
        </div>
        <div className="field">
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={datos.password}
            onChange={cambiar}
            required
          />
          <ReglasPassword password={datos.password} />
        </div>
        <div className="field">
          <label htmlFor="repetir">Repetir contraseña</label>
          <input
            id="repetir"
            name="repetir"
            type="password"
            autoComplete="new-password"
            value={datos.repetir}
            onChange={cambiar}
            required
          />
        </div>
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
  )
}
