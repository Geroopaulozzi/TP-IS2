import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'

import EstadoVacio from '../components/EstadoVacio.jsx'

export default function NoEncontradaPage() {
  return (
    <>
      <h1>Página no encontrada</h1>
      <EstadoVacio icono={Compass} accion={<Link to="/" className="btn">Volver al inicio</Link>}>
        La dirección no existe.
      </EstadoVacio>
    </>
  )
}
