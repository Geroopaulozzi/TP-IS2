// Resultado de una acción: verde si salió bien, rojo si no. `aviso` es { ok, texto } o null.
// El de error usa role="alert" para que los lectores de pantalla lo anuncien enseguida.
export default function Aviso({ aviso }) {
  if (!aviso) return null
  return (
    <p className={`alert ${aviso.ok ? 'alert-ok' : 'alert-error'}`} role={aviso.ok ? 'status' : 'alert'}>
      {aviso.texto}
    </p>
  )
}
