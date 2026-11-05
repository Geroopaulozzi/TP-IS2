import Campo from './Campo.jsx'
import ReglasPassword from './ReglasPassword.jsx'

// Contraseña nueva con sus reglas tildándose (HU-14) y el campo para repetirla.
// `onCambiar(campo, valor)` recibe 'password' o 'repetir'.
export default function CamposPasswordNueva({ label, password, repetir, onCambiar }) {
  return (
    <>
      <Campo id="password" label={label}>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => onCambiar('password', e.target.value)}
          required
        />
        <ReglasPassword password={password} />
      </Campo>
      <Campo id="repetir" label="Repetir contraseña">
        <input
          id="repetir"
          type="password"
          autoComplete="new-password"
          value={repetir}
          onChange={(e) => onCambiar('repetir', e.target.value)}
          required
        />
      </Campo>
    </>
  )
}
