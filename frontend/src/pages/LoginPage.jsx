import { useState } from 'react'
import { Link } from 'react-router-dom'

import Campo from '../components/Campo.jsx'
import PanelBienvenida from '../components/PanelBienvenida.jsx'
import { useSesion } from '../context/SesionContext.jsx'
import { HTTP } from '../services/api.js'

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
      setSinVerificar(e.status === HTTP.PROHIBIDO)
      setEnviando(false)
    }
  }

  return (
    <div className="acceso">
      <PanelBienvenida />
      <div className="auth">
        <h1>Iniciar sesión</h1>
        <form className="card" onSubmit={enviar}>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          {sinVerificar && (
            <p>
              <Link to="/verificar-mail">Reenviar el mail de verificación</Link>
            </p>
          )}
          <Campo id="username" label="Usuario o mail">
            <input
              id="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </Campo>
          <Campo id="password" label="Contraseña">
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Campo>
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
    </div>
  )
}
