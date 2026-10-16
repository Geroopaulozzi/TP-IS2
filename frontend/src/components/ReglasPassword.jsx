import { REGLAS_PASSWORD } from '../services/password.js'

// Lista de reglas que se van tildando mientras se escribe la contraseña (HU-14)
export default function ReglasPassword({ password }) {
  return (
    <ul className="reglas" aria-label="Requisitos de la contraseña">
      {REGLAS_PASSWORD.map(({ texto, cumple }) => {
        const ok = cumple(password)
        return (
          <li key={texto} className={ok ? 'cumple' : undefined}>
            <span aria-hidden="true">{ok ? '✓' : '•'}</span> {texto}
            <span className="sr-only">{ok ? ' (cumple)' : ' (falta)'}</span>
          </li>
        )
      })}
    </ul>
  )
}
