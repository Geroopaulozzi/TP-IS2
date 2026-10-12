import { Link } from 'react-router-dom'

export default function NoEncontradaPage() {
  return (
    <>
      <h1>Página no encontrada</h1>
      <p className="muted">La dirección no existe.</p>
      <Link to="/" className="btn">Volver al inicio</Link>
    </>
  )
}
