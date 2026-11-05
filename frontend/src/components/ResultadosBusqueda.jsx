import { MapPin, SearchX, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { NOMBRE_TIPO, iconoEquipo } from '../services/espacios.js'
import { fechaCorta, horaCorta } from '../services/horarios.js'
import EstadoVacio from './EstadoVacio.jsx'
import TipoIcono from './TipoIcono.jsx'

// Resultados de la búsqueda: cada espacio libre con su botón "Reservar" (HU-03).
// `onQuitarFiltros` (si hay filtros opcionales puestos) se ofrece cuando no hay resultados.
export default function ResultadosBusqueda({ espacios, busqueda, onQuitarFiltros }) {
  const { fecha, hora_inicio, hora_fin } = busqueda
  if (espacios.length === 0) {
    return (
      <EstadoVacio
        icono={SearchX}
        titulo="Sin espacios libres"
        accion={
          onQuitarFiltros && (
            <button type="button" className="btn btn-secundario" onClick={onQuitarFiltros}>
              Quitar filtros
            </button>
          )
        }
      >
        No hay espacios libres para ese horario. Probá con otro horario o con menos filtros.
      </EstadoVacio>
    )
  }
  // "Reservar" lleva a la nueva reserva con la fecha y el horario ya cargados (HU-06, S3-05)
  const reserva = new URLSearchParams({ fecha, hora_inicio, hora_fin })
  return (
    <section aria-label="Resultados">
      <h2 className="resultados-titulo" role="status">
        {espacios.length === 1 ? '1 espacio libre' : `${espacios.length} espacios libres`}
        <span className="muted">
          {' '}· {fechaCorta(fecha)}, {horaCorta(hora_inicio)} a {horaCorta(hora_fin)}
        </span>
      </h2>
      <ul className="resultados">
        {espacios.map((espacio) => (
          <li key={espacio.id} className="card resultado">
            <div className="resultado-cabecera">
              <TipoIcono tipo={espacio.tipo} />
              <div>
                <h3>{espacio.nombre}</h3>
                <p className="datos">
                  <span>{NOMBRE_TIPO[espacio.tipo]}</span>
                  <span><MapPin size={14} aria-hidden="true" />{espacio.sede.nombre}</span>
                  <span><Users size={14} aria-hidden="true" />{espacio.capacidad} personas</span>
                </p>
                {espacio.equipamiento.length > 0 && (
                  <ul className="chips" aria-label="Equipamiento">
                    {espacio.equipamiento.map((e) => {
                      const Icono = iconoEquipo(e.nombre)
                      return <li key={e.id}><Icono size={14} aria-hidden="true" />{e.nombre}</li>
                    })}
                  </ul>
                )}
              </div>
            </div>
            <Link to={`/reservar/${espacio.id}?${reserva}`} className="btn">Reservar</Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
