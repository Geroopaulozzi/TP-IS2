import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'
import { crearReserva, getEspacio } from '../services/api.js'
import {
  HORARIOS_FIN,
  HORARIOS_INICIO,
  fechaCorta,
  fechaISO,
  horaActual,
  horaCorta,
} from '../services/horarios.js'
import { leerUltimaBusqueda } from '../services/ultimaBusqueda.js'

// El motivo del docente se elige de esta lista (HU-06)
const MOTIVOS = ['Clase especial', 'Parcial', 'Recuperatorio', 'Otro']

const hhmm = (hora) => hora.slice(0, 5)
const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

function validar({ fecha, hora_inicio, hora_fin, catedra, motivo }, requiereCatedra) {
  const errores = {}
  if (!fecha) errores.fecha = 'Elegí una fecha.'
  else if (fecha < fechaISO()) errores.fecha = 'La fecha ya pasó.'
  if (!hora_inicio) errores.hora_inicio = 'Elegí la hora de inicio.'
  else if (fecha === fechaISO() && hora_inicio <= horaActual()) {
    errores.hora_inicio = 'Ese horario ya pasó.'
  }
  if (!hora_fin) errores.hora_fin = 'Elegí la hora de fin.'
  else if (hora_inicio && hora_fin <= hora_inicio) {
    errores.hora_fin = 'Tiene que ser después de la hora de inicio.'
  }
  if (requiereCatedra && !catedra.trim()) errores.catedra = 'Indicá la cátedra.'
  if (!motivo.trim()) errores.motivo = 'Indicá el motivo.'
  return errores
}

export default function ReservaPage() {
  const { espacioId } = useParams()
  const [params] = useSearchParams()
  const { permisos } = useSesion()
  const requiereCatedra = Boolean(permisos?.requiere_catedra)
  // Vuelve a la última búsqueda con todos sus filtros (si no hay, con la fecha y el horario)
  const volver = `/buscar?${leerUltimaBusqueda() ?? params}`

  const [espacio, setEspacio] = useState(null)
  const [errorCarga, setErrorCarga] = useState(null)
  const [datos, setDatos] = useState({
    fecha: params.get('fecha') ?? '',
    hora_inicio: params.get('hora_inicio') ?? '',
    hora_fin: params.get('hora_fin') ?? '',
    catedra: '',
    motivo: '',
  })
  const [errores, setErrores] = useState({})
  const [error, setError] = useState(null)
  const [conflicto, setConflicto] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [confirmada, setConfirmada] = useState(null)

  useEffect(() => {
    getEspacio(espacioId).then(setEspacio).catch((e) => setErrorCarga(e.message))
  }, [espacioId])

  function cambiar(evento) {
    setDatos({ ...datos, [evento.target.name]: evento.target.value })
  }

  async function enviar(evento) {
    evento.preventDefault()
    setError(null)
    setConflicto(false)
    const encontrados = validar(datos, requiereCatedra)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true)
    try {
      const creada = await crearReserva({
        espacio_id: Number(espacioId),
        fecha: datos.fecha,
        hora_inicio: datos.hora_inicio,
        hora_fin: datos.hora_fin,
        motivo: datos.motivo.trim(),
        ...(requiereCatedra && { catedra: datos.catedra.trim() }),
      })
      setConfirmada(creada)
    } catch (e) {
      setError(e.message)
      if (e.status === 409) setConflicto(true)
    } finally {
      setEnviando(false)
    }
  }

  let contenido

  if (errorCarga) {
    contenido = (
      <>
        <p className="volver"><Link to={volver}>← Volver a los resultados</Link></p>
        <h1>Nueva reserva</h1>
        <p className="alert alert-error" role="alert">{errorCarga}</p>
        <Link to={volver} className="btn">Volver a buscar</Link>
      </>
    )
  } else if (!espacio) {
    contenido = <p className="muted" role="status">Cargando espacio…</p>
  } else if (confirmada) {
    contenido = (
      <>
        <h1>Nueva reserva</h1>
        <div className="card">
          <p className="alert alert-ok" role="status">
            <strong>Reserva confirmada ✓</strong><br />
            <strong>{confirmada.espacio.nombre}</strong> · {confirmada.espacio.sede.nombre}<br />
            {capitalizar(fechaCorta(confirmada.fecha))} · {hhmm(confirmada.hora_inicio)} a{' '}
            {hhmm(confirmada.hora_fin)}<br />
            {confirmada.motivo}
            {confirmada.catedra && ` · ${confirmada.catedra}`}
          </p>
          <div className="acciones-columna">
            <Link to="/mis-reservas" className="btn btn-block">Ver mis reservas</Link>
            <Link to={volver} className="btn btn-secundario btn-block">Buscar otra aula</Link>
          </div>
        </div>
      </>
    )
  } else {
    contenido = (
      <>
        <p className="volver"><Link to={volver}>← Volver a los resultados</Link></p>
        <h1>Nueva reserva</h1>
        <div className="card">
          <p className="resumen-espacio">
            <strong>{espacio.nombre}</strong> · {espacio.sede.nombre} · {espacio.capacidad} personas
            {espacio.equipamiento.map((equipo) => ` · ${equipo.nombre}`)}
          </p>
          <form onSubmit={enviar} noValidate>
            {error && <p className="alert alert-error" role="alert">{error}</p>}

            <div className="franja-reserva">
              <Campo id="fecha" label="Fecha *" error={errores.fecha}>
                <input
                  id="fecha"
                  name="fecha"
                  type="date"
                  min={fechaISO()}
                  value={datos.fecha}
                  onChange={cambiar}
                  aria-invalid={Boolean(errores.fecha)}
                />
              </Campo>
              <Campo id="hora_inicio" label="Desde *" error={errores.hora_inicio}>
                <select
                  id="hora_inicio"
                  name="hora_inicio"
                  value={datos.hora_inicio}
                  onChange={cambiar}
                  aria-invalid={Boolean(errores.hora_inicio || conflicto)}
                >
                  <option value="">Elegí</option>
                  {HORARIOS_INICIO.map((h) => <option key={h} value={h}>{horaCorta(h)}</option>)}
                </select>
              </Campo>
              <Campo id="hora_fin" label="Hasta *" error={errores.hora_fin}>
                <select
                  id="hora_fin"
                  name="hora_fin"
                  value={datos.hora_fin}
                  onChange={cambiar}
                  aria-invalid={Boolean(errores.hora_fin || conflicto)}
                >
                  <option value="">Elegí</option>
                  {HORARIOS_FIN.map((h) => <option key={h} value={h}>{horaCorta(h)}</option>)}
                </select>
              </Campo>
            </div>

            {requiereCatedra && (
              <Campo id="catedra" label="Cátedra *" error={errores.catedra}>
                <input
                  id="catedra"
                  name="catedra"
                  value={datos.catedra}
                  onChange={cambiar}
                  aria-invalid={Boolean(errores.catedra)}
                />
              </Campo>
            )}
            <Campo id="motivo" label="Motivo *" error={errores.motivo}>
              {requiereCatedra ? (
                <select
                  id="motivo"
                  name="motivo"
                  value={datos.motivo}
                  onChange={cambiar}
                  aria-invalid={Boolean(errores.motivo)}
                >
                  <option value="">Elegí</option>
                  {MOTIVOS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              ) : (
                <input
                  id="motivo"
                  name="motivo"
                  value={datos.motivo}
                  onChange={cambiar}
                  aria-invalid={Boolean(errores.motivo)}
                />
              )}
            </Campo>

            <div className="acciones">
              <button type="submit" className="btn" disabled={enviando}>
                {enviando ? 'Confirmando…' : 'Confirmar reserva'}
              </button>
              <Link to={volver} className="btn btn-secundario">Cancelar</Link>
            </div>
          </form>
        </div>
      </>
    )
  }

  return <div className="angosta">{contenido}</div>
}

function Campo({ id, label, error, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <small className="error-campo">{error}</small>}
    </div>
  )
}
