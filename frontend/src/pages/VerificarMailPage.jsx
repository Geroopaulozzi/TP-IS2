import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import FormularioMail from '../components/FormularioMail.jsx'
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
