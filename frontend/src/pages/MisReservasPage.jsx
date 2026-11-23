import { CalendarX, MapPin, Pencil, Repeat, Trash2, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import Confirmar from '../components/Confirmar.jsx'
import Esqueleto from '../components/Esqueleto.jsx'
import EstadoVacio from '../components/EstadoVacio.jsx'
import TipoIcono from '../components/TipoIcono.jsx'
import { useAvisos } from '../context/AvisosContext.jsx'
import { useSesion } from '../context/SesionContext.jsx'
import { cancelarReserva, cancelarSerie, getMisReservas } from '../services/api.js'
import { fechaCorta, fechaTitulo, horaLegible, nombreDia } from '../services/horarios.js'
import { nombreReservas } from '../services/roles.js'

// Las reservas (ya ordenadas por fecha) agrupadas por día, para la agenda del celular
function porDia(reservas) {
  const dias = new Map()
  for (const reserva of reservas) {
    if (!dias.has(reserva.fecha)) dias.set(reserva.fecha, [])
    dias.get(reserva.fecha).push(reserva)
  }
  return [...dias]
}

export default function MisReservasPage() {
  const { permisos } = useSesion()
  const veTodas = Boolean(permisos?.ve_todas_las_reservas)
  const titulo = nombreReservas(permisos)
  const [reservas, setReservas] = useState(null)
  const [error, setError] = useState(null)
  // Reserva que se está por cancelar (el diálogo está abierto), y el resultado de la última
  const [aCancelar, setACancelar] = useState(null)
  const [cancelando, setCancelando] = useState(false)
  const avisar = useAvisos()
  // Si la reserva es de una serie semanal, se puede cancelar toda la serie (HU-12)
  const [todaLaSerie, setTodaLaSerie] = useState(false)

  useEffect(() => {
    getMisReservas().then(setReservas).catch((e) => setError(e.message))
  }, [])

  const deLaSerie = aCancelar?.serie_id ? reservas.filter((r) => r.serie_id === aCancelar.serie_id) : []

  function abrirCancelacion(reserva) {
    setTodaLaSerie(false)
    setACancelar(reserva)
  }

  async function confirmarCancelacion() {
    setCancelando(true)
    try {
      if (todaLaSerie) {
        const canceladas = await cancelarSerie(aCancelar.serie_id)
        setReservas(reservas.filter((r) => r.serie_id !== aCancelar.serie_id))
        avisar({
          ok: true,
          texto: `Se cancelaron ${canceladas.length} reservas de la serie de ${aCancelar.espacio.nombre}.`,
        })
      } else {
        await cancelarReserva(aCancelar.id)
        setReservas(reservas.filter((r) => r.id !== aCancelar.id))
        avisar({ ok: true, texto: `Reserva cancelada: ${describir(aCancelar)}.` })
      }
    } catch (e) {
      avisar({ ok: false, texto: e.message })
    } finally {
      setCancelando(false)
      setACancelar(null)
    }
  }

  const dialogo = (
    <>
      {aCancelar && (
        <Confirmar
          titulo="¿Cancelar la reserva?"
          confirmar={cancelando ? 'Cancelando…' : 'Sí, cancelar'}
          volver="No, volver"
          ocupado={cancelando}
          onConfirmar={confirmarCancelacion}
          onVolver={() => setACancelar(null)}
        >
          <p>{describir(aCancelar)}. El espacio va a quedar libre para otros.</p>
          {deLaSerie.length > 1 && (
            <label className="check">
              <input type="checkbox" checked={todaLaSerie} onChange={(e) => setTodaLaSerie(e.target.checked)} />
              Cancelar toda la serie semanal ({deLaSerie.length} fechas)
            </label>
          )}
        </Confirmar>
      )}
    </>
  )

  if (error) {
    return (
      <>
        <h1>{titulo}</h1>
        <p className="alert alert-error" role="alert">{error}</p>
      </>
    )
  }

  if (!reservas) {
    return (
      <>
        <h1>{titulo}</h1>
        <Esqueleto texto="Cargando reservas…" />
      </>
    )
  }

  if (reservas.length === 0) {
    return (
      <>
        <h1>{titulo}</h1>
        {dialogo}
        <EstadoVacio
          icono={CalendarX}
          titulo="Sin reservas"
          accion={permisos?.hace_reservas && <Link to="/buscar" className="btn">Buscar aulas</Link>}
        >
          {veTodas ? 'Todavía no hay reservas.' : 'Todavía no tenés reservas.'}
        </EstadoVacio>
      </>
    )
  }

  return (
    <>
      <h1>{titulo}</h1>
      {dialogo}

      <table className="tabla-reservas">
        <thead>
          <tr>
            <th>Espacio</th>
            <th>Sede</th>
            <th>Fecha</th>
            <th>Horario</th>
            <th>Motivo</th>
            {veTodas && <th>Usuario</th>}
            <th><span className="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          {reservas.map((reserva) => (
            <tr key={reserva.id}>
              <td>
                <span className="usuario-persona">
                  <TipoIcono tipo={reserva.espacio.tipo} tamano={18} />
                  <span>{reserva.espacio.nombre}<Semanal reserva={reserva} /></span>
                </span>
              </td>
              <td>{reserva.espacio.sede.nombre}</td>
              <td>{fechaTitulo(reserva.fecha)}</td>
              <td>{horaLegible(reserva.hora_inicio)} a {horaLegible(reserva.hora_fin)}</td>
              <td>{reserva.motivo}</td>
              {veTodas && <td>{reserva.usuario.nombre}</td>}
              <td>
                {/* El flex va en un div: en la celda misma rompe las líneas de la tabla */}
                <div className="acciones-reserva">
                  <LinkModificar reserva={reserva} />
                  <BotonCancelar reserva={reserva} onClick={abrirCancelacion} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Celular: agenda por día, con la hora grande y el color del tipo de espacio */}
      <div className="agenda">
        {porDia(reservas).map(([fecha, delDia]) => (
          <section key={fecha} className="agenda-dia" aria-label={nombreDia(fecha)}>
            <h2>{nombreDia(fecha)}</h2>
            <ul className="reservas-cards">
              {delDia.map((reserva) => (
                <li key={reserva.id} className={`card reserva-card tipo-${reserva.espacio.tipo}`}>
                  <div className="reserva-hora">
                    {horaLegible(reserva.hora_inicio)}
                    <small>a {horaLegible(reserva.hora_fin)}</small>
                  </div>
                  <strong>{reserva.espacio.nombre}<Semanal reserva={reserva} /></strong>
                  <div className="datos">
                    <span><MapPin size={14} aria-hidden="true" />{reserva.espacio.sede.nombre}</span>
                    <span>{reserva.motivo}</span>
                  </div>
                  {veTodas && (
                    <div className="datos"><span><User size={14} aria-hidden="true" />Reservó: {reserva.usuario.nombre}</span></div>
                  )}
                  <div className="acciones-reserva">
                    <LinkModificar reserva={reserva} />
                    <BotonCancelar reserva={reserva} onClick={abrirCancelacion} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

// "Aula 101 · mar 3/11, 8:00 a 10:00"
function describir(reserva) {
  return `${reserva.espacio.nombre} · ${fechaCorta(reserva.fecha)}, ${horaLegible(reserva.hora_inicio)} a ${horaLegible(reserva.hora_fin)}`
}

// Marca de las reservas que son parte de una serie semanal (HU-12)
function Semanal({ reserva }) {
  return reserva.serie_id ? (
    <span className="etiqueta"><Repeat size={12} aria-hidden="true" />Semanal</span>
  ) : null
}

function LinkModificar({ reserva }) {
  return (
    <Link
      to={`/mis-reservas/${reserva.id}/modificar`}
      className="btn btn-secundario btn-chico"
      aria-label={`Modificar ${describir(reserva)}`}
    >
      <Pencil size={14} aria-hidden="true" />
      Modificar
    </Link>
  )
}

function BotonCancelar({ reserva, onClick }) {
  return (
    <button
      type="button"
      className="btn btn-secundario btn-chico"
      aria-label={`Cancelar ${describir(reserva)}`}
      onClick={() => onClick(reserva)}
    >
      <Trash2 size={14} aria-hidden="true" />
      Cancelar
    </button>
  )
}
