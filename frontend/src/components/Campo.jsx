// Un campo de formulario: etiqueta, el control (input o select) y su error, si hay.
export default function Campo({ id, label, error, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <small className="error-campo">{error}</small>}
    </div>
  )
}
