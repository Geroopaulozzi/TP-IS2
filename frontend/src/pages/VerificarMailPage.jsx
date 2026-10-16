import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { reenviarVerificacion, verificarMail } from '../services/api.js'

// Con ?token=... (el link del mail) verifica la cuenta.
// Sin token, permite pedir que se reenvíe el mail (HU-15).
export default function VerificarMailPage() {
  const [params] = useSearchParams()
  const token = params.get('token')
  return token ? <Verificar token={token} /> : <Reenviar />
}

function Verificar({ token }) {
  // { ok: boolean, mensaje } o null mientras se verifica
  const [resultado, setResultado] = useState(null)

  useEffect(() => {
    verificarMail(token)
      .then(({ mensaje }) => setResultado({ ok: true, mensaje }))
      .catch((e) => setResultado({ ok: false, mensaje: e.message }))
  }, [token])

  return (
    <div className="auth">
      <h1>Verificar mail</h1>
      <div className="card">
        {!resultado && <p>Verificando…</p>}
        {resultado && (
          <>
            <p className={`alert ${resultado.ok ? 'alert-ok' : 'alert-error'}`} role="status">
              {resultado.mensaje}
            </p>
            {resultado.ok ? (
              <Link to="/login" className="btn btn-block">Iniciar sesión</Link>
            ) : (
              <Link to="/verificar-mail">Pedir un link nuevo</Link>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Reenviar() {
  return (
    <FormularioMail
      titulo="Reenviar mail de verificación"
      explicacion="Ingresá el mail con el que te registraste y te mandamos el link de nuevo."
      boton="Reenviar mail"
      enviar={reenviarVerificacion}
    />
  )
}

// Formulario de un solo campo (mail) que muestra el mensaje que devuelve el backend.
// Lo usan "reenviar verificación" y "olvidé mi contraseña".
export function FormularioMail({ titulo, explicacion, boton, enviar }) {
  const [email, setEmail] = useState('')
  const [mensaje, setMensaje] = useState(null)
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)

  async function alEnviar(evento) {
    evento.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      setMensaje((await enviar(email)).mensaje)
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="auth">
      <h1>{titulo}</h1>
      <form className="card" onSubmit={alEnviar}>
        {mensaje && <p className="alert alert-ok" role="status">{mensaje}</p>}
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <p className="muted">{explicacion}</p>
        <div className="field">
          <label htmlFor="email">Mail</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <button type="submit" className="btn btn-block" disabled={enviando}>{boton}</button>
      </form>
      <p className="links">
        <Link to="/login">Volver al login</Link>
      </p>
    </div>
  )
}
