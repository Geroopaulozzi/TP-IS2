import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import Confirmar from '../components/Confirmar.jsx'
import { useSesion } from '../context/SesionContext.jsx'
import { cancelarReserva, cancelarSerie, getMisReservas } from '../services/api.js'
import { fechaCorta } from '../services/horarios.js'

const hhmm = (hora) => hora.slice(0, 5)
const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

export default function MisReservasPage() {
  const { permisos } = useSesion()
  const veTodas = Boolean(permisos?.ve_todas_las_reservas)
  const [reservas, setReservas] = useState(null)
  const [error, setError] = useState(null)
  // Reserva que se está por cancelar (el diálogo está abierto), y el resultado de la última
  const [aCancelar, setACancelar] = useState(null)
  const [cancelando, setCancelando] = useState(false)
  const [aviso, setAviso] = useState(null)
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
        setAviso({
          ok: true,
          texto: `Se cancelaron ${canceladas.length} reservas de la serie de ${aCancelar.espacio.nombre}.`,
        })
      } else {
        await cancelarReserva(aCancelar.id)
        setReservas(reservas.filter((r) => r.id !== aCancelar.id))
        setAviso({ ok: true, texto: `Reserva cancelada: ${describir(aCancelar)}.` })
      }
    } catch (e) {
      setAviso({ ok: false, texto: e.message })
    } finally {
      setCancelando(false)
      setACancelar(null)
    }
  }

  const avisoYDialogo = (
    <>
      {aviso && (
        <p className={`alert ${aviso.ok ? 'alert-ok' : 'alert-error'}`} role={aviso.ok ? 'status' : 'alert'}>
          {aviso.texto}
        </p>
      )}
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
        <h1>Mis reservas</h1>
        <p className="alert alert-error" role="alert">{error}</p>
      </>
    )
  }

  if (!reservas) {
    return <p className="muted" role="status">Cargando reservas…</p>
  }

  if (reservas.length === 0) {
    return (
      <>
        <h1>Mis reservas</h1>
        {avisoYDialogo}
        <div className="card">
          <p className="alert alert-vacio">Todavía no tenés reservas.</p>
          <Link to="/buscar" className="btn">Buscar aulas</Link>
        </div>
      </>
    )
  }

  return (
    <>
      <h1>Mis reservas</h1>
      {avisoYDialogo}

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
              <td>{reserva.espacio.nombre}<Semanal reserva={reserva} /></td>
              <td>{reserva.espacio.sede.nombre}</td>
              <td>{capitalizar(fechaCorta(reserva.fecha))}</td>
              <td>{hhmm(reserva.hora_inicio)} a {hhmm(reserva.hora_fin)}</td>
              <td>{reserva.motivo}</td>
              {veTodas && <td>{reserva.usuario.nombre}</td>}
              <td className="acciones-reserva">
                <LinkModificar reserva={reserva} />
                <BotonCancelar reserva={reserva} onClick={abrirCancelacion} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="reservas-cards">
        {reservas.map((reserva) => (
          <li key={reserva.id} className="card reserva-card">
            <strong>{reserva.espacio.nombre}<Semanal reserva={reserva} /></strong>
            <div className="muted">{reserva.espacio.sede.nombre}</div>
            <div>
              {capitalizar(fechaCorta(reserva.fecha))} · {hhmm(reserva.hora_inicio)} a{' '}
              {hhmm(reserva.hora_fin)}
            </div>
            <div className="muted">{reserva.motivo}</div>
            {veTodas && <div className="muted">Reservó: {reserva.usuario.nombre}</div>}
            <div className="acciones-reserva">
              <LinkModificar reserva={reserva} />
              <BotonCancelar reserva={reserva} onClick={abrirCancelacion} />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

// "Aula 101 · mar 3/11, 8:00 a 10:00"
function describir(reserva) {
  return `${reserva.espacio.nombre} · ${fechaCorta(reserva.fecha)}, ${hhmm(reserva.hora_inicio)} a ${hhmm(reserva.hora_fin)}`
}

// Marca de las reservas que son parte de una serie semanal (HU-12)
function Semanal({ reserva }) {
  return reserva.serie_id ? <span className="etiqueta">Semanal</span> : null
}

function LinkModificar({ reserva }) {
  return (
    <Link
      to={`/mis-reservas/${reserva.id}/modificar`}
      className="btn btn-secundario btn-chico"
      aria-label={`Modificar ${describir(reserva)}`}
    >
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
      Cancelar
    </button>
  )
}
