import { ICONO_TIPO, NOMBRE_TIPO } from '../services/espacios.js'

// Ícono del tipo de espacio, en un cuadrado con su color
export default function TipoIcono({ tipo, tamano = 22 }) {
  const Icono = ICONO_TIPO[tipo]
  return (
    <span className={`tipo-icono tipo-${tipo}`} title={NOMBRE_TIPO[tipo]} aria-hidden="true">
      <Icono size={tamano} className="icono" />
    </span>
  )
}
