import { fechaTitulo, hhmm } from '../services/horarios.js'

// Cartel verde con una reserva recién confirmada o modificada (HU-06, HU-11)
export default function ResumenReserva({ titulo, reserva }) {
  return (
    <p className="alert alert-ok" role="status">
      <strong>{titulo}</strong><br />
      <strong>{reserva.espacio.nombre}</strong> · {reserva.espacio.sede.nombre}<br />
      {fechaTitulo(reserva.fecha)} · {hhmm(reserva.hora_inicio)} a {hhmm(reserva.hora_fin)}<br />
      {reserva.motivo}
      {reserva.catedra && ` · ${reserva.catedra}`}
    </p>
  )
}
