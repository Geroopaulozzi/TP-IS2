import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import CamposPasswordNueva from '../components/CamposPasswordNueva.jsx'
import { restablecerPassword } from '../services/api.js'
import { errorPasswordNueva } from '../services/password.js'

// Se llega desde el link del mail de "olvidé mi contraseña" (HU-16)
export default function RestablecerPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [claves, setClaves] = useState({ password: '', repetir: '' })
  const [error, setError] = useState(null)
  const [listo, setListo] = useState(null)
  const [enviando, setEnviando] = useState(false)

  if (!token) {
    return (
      <div className="auth">
        <h1>Elegir contraseña nueva</h1>
        <div className="card">
          <p className="alert alert-error" role="alert">El link está incompleto.</p>
          <Link to="/recuperar-password">Pedir un link nuevo</Link>
        </div>
      </div>
    )
  }

  async function enviar(evento) {
    evento.preventDefault()
    setError(null)
    const errorPassword = errorPasswordNueva(claves.password, claves.repetir)
    if (errorPassword) {
      setError(errorPassword)
      return
    }
    setEnviando(true)
    try {
      setListo((await restablecerPassword(token, claves.password)).mensaje)
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(false)
    }
  }

  if (listo) {
    return (
      <div className="auth">
        <h1>Contraseña cambiada</h1>
        <div className="card">
          <p className="alert alert-ok" role="status">{listo}</p>
          <Link to="/login" className="btn btn-block">Iniciar sesión</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="auth">
      <h1>Elegir contraseña nueva</h1>
      <form className="card" onSubmit={enviar}>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <CamposPasswordNueva
          label="Contraseña nueva"
          password={claves.password}
          repetir={claves.repetir}
          onCambiar={(campo, valor) => setClaves({ ...claves, [campo]: valor })}
        />
        <button type="submit" className="btn btn-block" disabled={enviando}>Cambiar contraseña</button>
      </form>
      <p className="links">
        <Link to="/recuperar-password">Pedir un link nuevo</Link>
      </p>
    </div>
  )
}
