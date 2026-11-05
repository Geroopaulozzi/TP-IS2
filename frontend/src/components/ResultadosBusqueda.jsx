import { Link } from 'react-router-dom'

import { NOMBRE_TIPO } from '../services/espacios.js'
import { fechaCorta, horaCorta } from '../services/horarios.js'

// Resultados de la búsqueda: cada espacio libre con su botón "Reservar" (HU-03)
export default function ResultadosBusqueda({ espacios, busqueda }) {
  const { fecha, hora_inicio, hora_fin } = busqueda
  if (espacios.length === 0) {
    return (
      <p className="alert alert-vacio" role="status">
        No hay espacios libres para ese horario. Probá con otro horario o con menos filtros.
      </p>
    )
  }
  // "Reservar" lleva a la nueva reserva con la fecha y el horario ya cargados (HU-06, S3-05)
  const reserva = new URLSearchParams({ fecha, hora_inicio, hora_fin })
  return (
    <section aria-label="Resultados">
      <h2 role="status">
        {espacios.length === 1 ? '1 espacio libre' : `${espacios.length} espacios libres`}
        <span className="muted">
          {' '}· {fechaCorta(fecha)}, {horaCorta(hora_inicio)} a {horaCorta(hora_fin)}
        </span>
      </h2>
      <ul className="resultados">
        {espacios.map((espacio) => (
          <li key={espacio.id} className="card resultado">
            <div>
              <h3>{espacio.nombre}</h3>
              <p className="muted">
                {NOMBRE_TIPO[espacio.tipo]} · {espacio.sede.nombre} · {espacio.capacidad} personas
              </p>
              {espacio.equipamiento.length > 0 && (
                <ul className="chips" aria-label="Equipamiento">
                  {espacio.equipamiento.map((e) => <li key={e.id}>{e.nombre}</li>)}
                </ul>
              )}
            </div>
            <Link to={`/reservar/${espacio.id}?${reserva}`} className="btn">Reservar</Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
