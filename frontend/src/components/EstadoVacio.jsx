// Cuando no hay nada para mostrar: ícono grande, explicación y, si hay, qué hacer
export default function EstadoVacio({ icono: Icono, titulo, children, accion }) {
  return (
    <div className="card vacio">
      <span className="vacio-icono" aria-hidden="true"><Icono size={32} /></span>
      {titulo && <h2>{titulo}</h2>}
      <p role="status">{children}</p>
      {accion}
    </div>
  )
}
