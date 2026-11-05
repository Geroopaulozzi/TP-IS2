import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'

import FormularioReserva, { validarReserva } from '../components/FormularioReserva.jsx'
import { useSesion } from '../context/SesionContext.jsx'
import { crearReserva, crearReservasPeriodicas, getEspacio } from '../services/api.js'
import { diaSemanaPlural, fechaCorta } from '../services/horarios.js'
import { leerUltimaBusqueda } from '../services/ultimaBusqueda.js'

const hhmm = (hora) => hora.slice(0, 5)
const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

export default function ReservaPage() {
  const { espacioId } = useParams()
  const [params] = useSearchParams()
  const { permisos } = useSesion()
  const requiereCatedra = Boolean(permisos?.requiere_catedra)
  const puedeRepetir = Boolean(permisos?.reservas_periodicas)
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
    repetir: false,
    hasta: '',
  })
  const [errores, setErrores] = useState({})
  const [error, setError] = useState(null)
  const [conflicto, setConflicto] = useState(false)
  const [enviando, setEnviando] = useState(false)
  // Las reservas creadas: una, o una por semana si es periódica (HU-12)
  const [confirmadas, setConfirmadas] = useState(null)

  useEffect(() => {
    getEspacio(espacioId).then(setEspacio).catch((e) => setErrorCarga(e.message))
  }, [espacioId])

  async function enviar(evento) {
    evento.preventDefault()
    setError(null)
    setConflicto(false)
    const encontrados = validarReserva(datos, requiereCatedra)
    if (datos.repetir) {
      if (!datos.hasta) encontrados.hasta = 'Elegí hasta qué fecha se repite.'
      else if (datos.fecha && datos.hasta < datos.fecha) encontrados.hasta = 'Tiene que ser después de la primera fecha.'
    }
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true)
    try {
      const reserva = {
        espacio_id: Number(espacioId),
        fecha: datos.fecha,
        hora_inicio: datos.hora_inicio,
        hora_fin: datos.hora_fin,
        motivo: datos.motivo.trim(),
        ...(requiereCatedra && { catedra: datos.catedra.trim() }),
      }
      setConfirmadas(
        datos.repetir
          ? await crearReservasPeriodicas({ ...reserva, hasta: datos.hasta })
          : [await crearReserva(reserva)],
      )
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
  } else if (confirmadas) {
    const [confirmada] = confirmadas
    const ultima = confirmadas.at(-1)
    contenido = (
      <>
        <h1>Nueva reserva</h1>
        <div className="card">
          <p className="alert alert-ok" role="status">
            <strong>{confirmadas.length > 1 ? `${confirmadas.length} reservas confirmadas ✓` : 'Reserva confirmada ✓'}</strong><br />
            <strong>{confirmada.espacio.nombre}</strong> · {confirmada.espacio.sede.nombre}<br />
            {confirmadas.length > 1 ? (
              <>
                Todos los {diaSemanaPlural(confirmada.fecha)} de {hhmm(confirmada.hora_inicio)} a{' '}
                {hhmm(confirmada.hora_fin)}, del {fechaCorta(confirmada.fecha)} al {fechaCorta(ultima.fecha)}
              </>
            ) : (
              <>
                {capitalizar(fechaCorta(confirmada.fecha))} · {hhmm(confirmada.hora_inicio)} a{' '}
                {hhmm(confirmada.hora_fin)}
              </>
            )}
            <br />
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
          <FormularioReserva
            datos={datos}
            onCambiar={setDatos}
            requiereCatedra={requiereCatedra}
            errores={errores}
            error={error}
            conflicto={conflicto}
            onEnviar={enviar}
            enviando={enviando}
            textoEnviar="Confirmar reserva"
            textoEnviando="Confirmando…"
            cancelarA={volver}
          >
            {puedeRepetir && (
              <fieldset className="field repetir">
                <legend className="sr-only">Repetir</legend>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={datos.repetir}
                    onChange={(e) => setDatos({ ...datos, repetir: e.target.checked })}
                  />
                  Repetir todas las semanas
                  {datos.fecha && ` (todos los ${diaSemanaPlural(datos.fecha)})`}
                </label>
                {datos.repetir && (
                  <div className="field">
                    <label htmlFor="hasta">Repetir hasta *</label>
                    <input
                      id="hasta"
                      type="date"
                      min={datos.fecha || undefined}
                      value={datos.hasta}
                      onChange={(e) => setDatos({ ...datos, hasta: e.target.value })}
                      aria-invalid={Boolean(errores.hasta)}
                    />
                    {errores.hasta && <small className="error-campo">{errores.hasta}</small>}
                    <small className="muted">Si alguna semana choca con otra reserva, no se reserva ninguna.</small>
                  </div>
                )}
              </fieldset>
            )}
          </FormularioReserva>
        </div>
      </>
    )
  }

  return <div className="angosta">{contenido}</div>
}
