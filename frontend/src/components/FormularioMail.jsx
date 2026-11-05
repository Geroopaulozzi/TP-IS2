import { useState } from 'react'
import { Link } from 'react-router-dom'

import Aviso from './Aviso.jsx'
import Campo from './Campo.jsx'

// Formulario de un solo campo (mail) que muestra el mensaje que devuelve el backend.
// Lo usan "reenviar verificación" y "olvidé mi contraseña".
export default function FormularioMail({ titulo, explicacion, boton, enviar }) {
  const [email, setEmail] = useState('')
  const [aviso, setAviso] = useState(null)
  const [enviando, setEnviando] = useState(false)

  async function alEnviar(evento) {
    evento.preventDefault()
    setAviso(null)
    setEnviando(true)
    try {
      setAviso({ ok: true, texto: (await enviar(email)).mensaje })
    } catch (e) {
      setAviso({ ok: false, texto: e.message })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="auth">
      <h1>{titulo}</h1>
      <form className="card" onSubmit={alEnviar}>
        <Aviso aviso={aviso} />
        <p className="muted">{explicacion}</p>
        <Campo id="email" label="Mail">
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Campo>
        <button type="submit" className="btn btn-block" disabled={enviando}>{boton}</button>
      </form>
      <p className="links">
        <Link to="/login">Volver al login</Link>
      </p>
    </div>
  )
}
