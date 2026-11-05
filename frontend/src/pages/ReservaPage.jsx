import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'

import FormularioReserva, { validarReserva } from '../components/FormularioReserva.jsx'
import { useSesion } from '../context/SesionContext.jsx'
import { crearReserva, getEspacio } from '../services/api.js'
import { fechaCorta } from '../services/horarios.js'
import { leerUltimaBusqueda } from '../services/ultimaBusqueda.js'

const hhmm = (hora) => hora.slice(0, 5)
const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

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

  async function enviar(evento) {
    evento.preventDefault()
    setError(null)
    setConflicto(false)
    const encontrados = validarReserva(datos, requiereCatedra)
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
          />
        </div>
      </>
    )
  }

  return <div className="angosta">{contenido}</div>
}
