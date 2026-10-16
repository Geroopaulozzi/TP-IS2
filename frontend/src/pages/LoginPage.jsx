import { useState } from 'react'
import { Link } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'

export default function LoginPage() {
  const { iniciarSesion } = useSesion()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [sinVerificar, setSinVerificar] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setError(null)
    setSinVerificar(false)
    setEnviando(true)
    try {
      // Con la sesión iniciada, SoloSinSesion lleva a la pantalla que corresponde
      await iniciarSesion(username, password)
    } catch (e) {
      setError(e.message)
      // 403 en el login = el mail no está verificado (HU-15)
      setSinVerificar(e.status === 403)
      setEnviando(false)
    }
  }

  return (
    <div className="auth">
      <h1>Iniciar sesión</h1>
      <form className="card" onSubmit={enviar}>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        {sinVerificar && (
          <p>
            <Link to="/verificar-mail">Reenviar el mail de verificación</Link>
          </p>
        )}
        <div className="field">
          <label htmlFor="username">Usuario o mail</label>
          <input
            id="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-block" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
      <p className="links">
        <Link to="/recuperar-password">¿Olvidaste tu contraseña?</Link>
        <span>
          ¿No tenés cuenta? <Link to="/registro">Registrate</Link>
        </span>
      </p>
    </div>
  )
}
