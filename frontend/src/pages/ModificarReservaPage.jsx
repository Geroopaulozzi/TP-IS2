import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import FormularioReserva, { validarReserva } from '../components/FormularioReserva.jsx'
import ResumenReserva from '../components/ResumenReserva.jsx'
import TipoIcono from '../components/TipoIcono.jsx'
import { useSesion } from '../context/SesionContext.jsx'
import { HTTP, getReserva, modificarReserva } from '../services/api.js'
import { fechaTitulo, hhmm, horaLegible } from '../services/horarios.js'
import { nombreReservas } from '../services/roles.js'

// Cambiar la fecha, el horario o el motivo de una reserva futura (HU-11).
// El espacio no se cambia: para otro espacio se cancela y se hace una nueva.
export default function ModificarReservaPage() {
  const { reservaId } = useParams()
  const { permisos } = useSesion()
  const [reserva, setReserva] = useState(null)
  const [errorCarga, setErrorCarga] = useState(null)
  const [datos, setDatos] = useState(null)
  const [errores, setErrores] = useState({})
  const [error, setError] = useState(null)
  const [conflicto, setConflicto] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [guardada, setGuardada] = useState(null)

  useEffect(() => {
    getReserva(reservaId)
      .then((r) => {
        setReserva(r)
        setDatos({
          fecha: r.fecha,
          hora_inicio: hhmm(r.hora_inicio),
          hora_fin: hhmm(r.hora_fin),
          catedra: r.catedra ?? '',
          motivo: r.motivo,
        })
      })
      .catch((e) => setErrorCarga(e.message))
  }, [reservaId])

  // Las reglas de cátedra y motivo son las del dueño de la reserva (si el admin
  // modifica la de un docente, la cátedra sigue siendo obligatoria)
  const requiereCatedra = Boolean(reserva?.requiere_catedra)

  async function enviar(evento) {
    evento.preventDefault()
    setError(null)
    setConflicto(false)
    const encontrados = validarReserva(datos, requiereCatedra)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true)
    try {
      setGuardada(
        await modificarReserva(reserva.id, {
          fecha: datos.fecha,
          hora_inicio: datos.hora_inicio,
          hora_fin: datos.hora_fin,
          motivo: datos.motivo.trim(),
          ...(requiereCatedra && { catedra: datos.catedra.trim() }),
        }),
      )
    } catch (e) {
      // Si choca con otra reserva, la original queda como estaba (lo garantiza el backend)
      setError(e.message)
      if (e.status === HTTP.CONFLICTO) setConflicto(true)
    } finally {
      setEnviando(false)
    }
  }

  let contenido
  if (errorCarga) {
    contenido = (
      <>
        <h1>Modificar reserva</h1>
        <p className="alert alert-error" role="alert">{errorCarga}</p>
        <Link to="/mis-reservas" className="btn">Volver a {nombreReservas(permisos).toLowerCase()}</Link>
      </>
    )
  } else if (!reserva) {
    contenido = <p className="muted" role="status">Cargando reserva…</p>
  } else if (guardada) {
    contenido = (
      <>
        <h1>Modificar reserva</h1>
        <div className="card">
          <ResumenReserva titulo="Reserva modificada ✓" reserva={guardada} />
          <Link to="/mis-reservas" className="btn btn-block">Volver a {nombreReservas(permisos).toLowerCase()}</Link>
        </div>
      </>
    )
  } else {
    contenido = (
      <>
        <p className="volver"><Link to="/mis-reservas">← Volver a {nombreReservas(permisos).toLowerCase()}</Link></p>
        <h1>Modificar reserva</h1>
        <div className="card">
          <div className="resumen-espacio resumen-fijo">
            <TipoIcono tipo={reserva.espacio.tipo} />
            <p>
              <strong>{reserva.espacio.nombre}</strong> · {reserva.espacio.sede.nombre} ·{' '}
              {reserva.espacio.capacidad} personas
              <br />
              <span className="muted">
                Ahora: {fechaTitulo(reserva.fecha)}, {horaLegible(reserva.hora_inicio)} a{' '}
                {horaLegible(reserva.hora_fin)}
              </span>
            </p>
          </div>
          <FormularioReserva
            datos={datos}
            onCambiar={setDatos}
            requiereCatedra={requiereCatedra}
            errores={errores}
            error={error}
            conflicto={conflicto}
            onEnviar={enviar}
            enviando={enviando}
            textoEnviar="Guardar cambios"
            textoEnviando="Guardando…"
            cancelarA="/mis-reservas"
          />
        </div>
      </>
    )
  }

  return <div className="angosta">{contenido}</div>
}
