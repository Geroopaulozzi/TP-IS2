import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'
import { getMisReservas } from '../services/api.js'
import { fechaCorta } from '../services/horarios.js'

const hhmm = (hora) => hora.slice(0, 5)
const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

export default function MisReservasPage() {
  const { permisos } = useSesion()
  const veTodas = Boolean(permisos?.ve_todas_las_reservas)
  const [reservas, setReservas] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    getMisReservas().then(setReservas).catch((e) => setError(e.message))
  }, [])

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
        <div className="card">
          <p className="alert alert-vacio" role="status">Todavía no tenés reservas.</p>
          <Link to="/buscar" className="btn">Buscar aulas</Link>
        </div>
      </>
    )
  }

  return (
    <>
      <h1>Mis reservas</h1>

      <table className="tabla-reservas">
        <thead>
          <tr>
            <th>Espacio</th>
            <th>Sede</th>
            <th>Fecha</th>
            <th>Horario</th>
            <th>Motivo</th>
            {veTodas && <th>Usuario</th>}
          </tr>
        </thead>
        <tbody>
          {reservas.map((reserva) => (
            <tr key={reserva.id}>
              <td>{reserva.espacio.nombre}</td>
              <td>{reserva.espacio.sede.nombre}</td>
              <td>{capitalizar(fechaCorta(reserva.fecha))}</td>
              <td>{hhmm(reserva.hora_inicio)} a {hhmm(reserva.hora_fin)}</td>
              <td>{reserva.motivo}</td>
              {veTodas && <td>{reserva.usuario.nombre}</td>}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="reservas-cards">
        {reservas.map((reserva) => (
          <li key={reserva.id} className="card reserva-card">
            <strong>{reserva.espacio.nombre}</strong>
            <div className="muted">{reserva.espacio.sede.nombre}</div>
            <div>
              {capitalizar(fechaCorta(reserva.fecha))} · {hhmm(reserva.hora_inicio)} a{' '}
              {hhmm(reserva.hora_fin)}
            </div>
            <div className="muted">{reserva.motivo}</div>
            {veTodas && <div className="muted">Reservó: {reserva.usuario.nombre}</div>}
          </li>
        ))}
      </ul>
    </>
  )
}
