import FormularioMail from '../components/FormularioMail.jsx'
import { recuperarPassword } from '../services/api.js'

// "Olvidé mi contraseña": manda el mail con el link para elegir una nueva (HU-16)
export default function RecuperarPasswordPage() {
  return (
    <FormularioMail
      titulo="Recuperar contraseña"
      explicacion="Ingresá el mail de tu cuenta y te mandamos un link para elegir una contraseña nueva."
      boton="Mandar link"
      enviar={recuperarPassword}
    />
  )
}
