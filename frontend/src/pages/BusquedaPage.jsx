import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'
import { buscarEspacios, getEquipamiento, getSedes, getToken } from '../services/api.js'
import { NOMBRE_TIPO } from '../services/espacios.js'
import {
  HORARIOS_FIN,
  HORARIOS_INICIO,
  fechaCorta,
  fechaISO,
  horaActual,
  horaCorta,
} from '../services/horarios.js'
import { guardarUltimaBusqueda, leerUltimaBusqueda } from '../services/ultimaBusqueda.js'

const OBLIGATORIOS = ['fecha', 'hora_inicio', 'hora_fin']
const VACIO = { fecha: '', hora_inicio: '', hora_fin: '', capacidad_min: '', sede_id: '', tipo: '', equipamiento: [] }

const esId = (valor) => /^\d+$/.test(valor)
const esCapacidad = (valor) => /^\d+$/.test(valor) && Number(valor) > 0

// La búsqueda vive en la URL (?fecha=...&hora_inicio=...): así al volver de una reserva
// o al recargar la página siguen los mismos resultados. Los filtros opcionales que no son
// válidos (una URL editada a mano o vieja) se descartan y se busca sin ellos.
function leerFiltros(params, tipos) {
  const filtros = { ...VACIO, equipamiento: params.getAll('equipamiento').filter(esId) }
  for (const clave of Object.keys(VACIO)) {
    if (clave !== 'equipamiento') filtros[clave] = params.get(clave) ?? ''
  }
  if (!esCapacidad(filtros.capacidad_min)) filtros.capacidad_min = ''
  if (!esId(filtros.sede_id)) filtros.sede_id = ''
  if (!tipos.includes(filtros.tipo)) filtros.tipo = ''
  return filtros
}

// Los filtros como parámetros de la URL, sin los vacíos
function aParams(filtros) {
  const params = new URLSearchParams()
  for (const [clave, valor] of Object.entries(filtros)) {
    if (Array.isArray(valor)) valor.forEach((v) => params.append(clave, v))
    else if (valor) params.set(clave, valor)
  }
  return params
}

const yaPaso = (fecha, hora) => fecha < fechaISO() || (fecha === fechaISO() && hora <= horaActual())

// Sin búsqueda en la URL (se entró desde la barra o se volvió de una reserva) se recupera la
// última. Si su fecha ya pasó, se conservan los filtros y se pide una fecha nueva.
function busquedaInicial(params) {
  const guardada = leerUltimaBusqueda()
  if (params.size > 0 || !guardada) return params
  const recuperada = new URLSearchParams(guardada)
  if (yaPaso(recuperada.get('fecha') ?? '', recuperada.get('hora_inicio') ?? '')) {
    OBLIGATORIOS.forEach((clave) => recuperada.delete(clave))
  }
  return recuperada
}

// Mismas reglas que el backend, para marcar el campo antes de buscar (HU-03, HU-04)
function validar({ fecha, hora_inicio, hora_fin, capacidad_min }) {
  const errores = {}
  if (!fecha) errores.fecha = 'Elegí una fecha.'
  else if (fecha < fechaISO()) errores.fecha = 'La fecha ya pasó.'
  if (!hora_inicio) errores.hora_inicio = 'Elegí la hora de inicio.'
  else if (fecha === fechaISO() && hora_inicio <= horaActual()) errores.hora_inicio = 'Ese horario ya pasó.'
  if (!hora_fin) errores.hora_fin = 'Elegí la hora de fin.'
  else if (hora_inicio && hora_fin <= hora_inicio) errores.hora_fin = 'Tiene que ser después de la hora de inicio.'
  // Vacía no es error: se busca sin ese filtro
  if (capacidad_min && !esCapacidad(capacidad_min)) errores.capacidad_min = 'Tiene que ser un número mayor a 0.'
  return errores
}

export default function BusquedaPage() {
  const { permisos } = useSesion()
  const tipos = permisos?.tipos_reservables ?? []
  const [params, setParams] = useSearchParams()
  const [inicial] = useState(() => busquedaInicial(params))
  const [filtros, setFiltros] = useState(() => leerFiltros(inicial, tipos))
  const [errores, setErrores] = useState({})
  const [verFiltros, setVerFiltros] = useState(false)
  const [sedes, setSedes] = useState([])
  const [equipos, setEquipos] = useState([])
  // { espacios, busqueda } de la última búsqueda, o null si todavía no se buscó
  const [resultado, setResultado] = useState(null)
  const [error, setError] = useState(null)
  const [buscando, setBuscando] = useState(false)

  useEffect(() => {
    getSedes().then(setSedes).catch(() => {})
    getEquipamiento().then(setEquipos).catch(() => {})
    // Si se recuperó la última búsqueda, se pasa a la URL (y eso dispara la búsqueda)
    if (inicial !== params) setParams(inicial, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Cada vez que cambia la búsqueda en la URL, se consulta la API
  useEffect(() => {
    const busqueda = leerFiltros(params, tipos)
    if (OBLIGATORIOS.some((clave) => !busqueda[clave])) return
    // Solo con la sesión abierta: si se tocó "Salir" con esta búsqueda en curso, no se guarda
    if (getToken()) guardarUltimaBusqueda(aParams(busqueda).toString())
    setBuscando(true)
    setError(null)
    buscarEspacios(busqueda)
      .then((espacios) => setResultado({ espacios, busqueda }))
      .catch((e) => {
        setResultado(null)
        setError(e.message)
      })
      .finally(() => setBuscando(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  function cambiar(evento) {
    setFiltros({ ...filtros, [evento.target.name]: evento.target.value })
  }

  function cambiarEquipo(evento) {
    const { value, checked } = evento.target
    const equipamiento = checked
      ? [...filtros.equipamiento, value]
      : filtros.equipamiento.filter((id) => id !== value)
    setFiltros({ ...filtros, equipamiento })
  }

  function enviar(evento) {
    evento.preventDefault()
    const encontrados = validar(filtros)
    setErrores(encontrados)
    // En el celular, si el error está en un filtro plegado, se despliegan para que se vea
    if (encontrados.capacidad_min) setVerFiltros(true)
    if (Object.keys(encontrados).length > 0) return
    setParams(aParams(filtros))
  }

  // Cuántos filtros opcionales hay activos, para "Más filtros (n)" en el celular
  const activos =
    [filtros.capacidad_min, filtros.sede_id, filtros.tipo].filter(Boolean).length +
    filtros.equipamiento.length

  return (
    <>
      <h1>Buscar aulas</h1>
      <form className="card busqueda" onSubmit={enviar} noValidate>
        <div className="busqueda-obligatorios">
          <Campo id="fecha" label="Fecha *" error={errores.fecha}>
            <input
              id="fecha"
              name="fecha"
              type="date"
              min={fechaISO()}
              value={filtros.fecha}
              onChange={cambiar}
              aria-invalid={Boolean(errores.fecha)}
            />
          </Campo>
          <Campo id="hora_inicio" label="Desde *" error={errores.hora_inicio}>
            <select
              id="hora_inicio"
              name="hora_inicio"
              value={filtros.hora_inicio}
              onChange={cambiar}
              aria-invalid={Boolean(errores.hora_inicio)}
            >
              <option value="">Elegí</option>
              {HORARIOS_INICIO.map((h) => <option key={h} value={h}>{horaCorta(h)}</option>)}
            </select>
          </Campo>
          <Campo id="hora_fin" label="Hasta *" error={errores.hora_fin}>
            <select
              id="hora_fin"
              name="hora_fin"
              value={filtros.hora_fin}
              onChange={cambiar}
              aria-invalid={Boolean(errores.hora_fin)}
            >
              <option value="">Elegí</option>
              {HORARIOS_FIN.map((h) => <option key={h} value={h}>{horaCorta(h)}</option>)}
            </select>
          </Campo>
        </div>

        <button
          type="button"
          className="toggle-filtros"
          aria-expanded={verFiltros}
          onClick={() => setVerFiltros(!verFiltros)}
        >
          Más filtros{activos > 0 && ` (${activos})`} {verFiltros ? '▴' : '▾'}
        </button>

        <div className={`busqueda-opcionales${verFiltros ? ' abierto' : ''}`}>
          <Campo id="capacidad_min" label="Capacidad mínima" error={errores.capacidad_min}>
            <input
              id="capacidad_min"
              name="capacidad_min"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={filtros.capacidad_min}
              onChange={cambiar}
              aria-invalid={Boolean(errores.capacidad_min)}
            />
          </Campo>
          <Campo id="sede_id" label="Sede">
            <select id="sede_id" name="sede_id" value={filtros.sede_id} onChange={cambiar}>
              <option value="">Todas</option>
              {sedes.map((s) => <option key={s.id} value={String(s.id)}>{s.nombre}</option>)}
            </select>
          </Campo>
          {/* Solo los tipos que el rol puede reservar (HU-02); con uno solo no hace falta elegir */}
          {tipos.length > 1 && (
            <Campo id="tipo" label="Tipo de espacio">
              <select id="tipo" name="tipo" value={filtros.tipo} onChange={cambiar}>
                <option value="">Todos</option>
                {tipos.map((t) => <option key={t} value={t}>{NOMBRE_TIPO[t]}</option>)}
              </select>
            </Campo>
          )}
          {equipos.length > 0 && (
            <fieldset className="field equipos">
              <legend>Equipamiento</legend>
              {equipos.map((e) => (
                <label key={e.id} className="check">
                  <input
                    type="checkbox"
                    value={String(e.id)}
                    checked={filtros.equipamiento.includes(String(e.id))}
                    onChange={cambiarEquipo}
                  />
                  {e.nombre}
                </label>
              ))}
            </fieldset>
          )}
        </div>

        <button type="submit" className="btn btn-block" disabled={buscando}>
          {buscando ? 'Buscando…' : 'Buscar'}
        </button>
      </form>

      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {resultado && <Resultados {...resultado} />}
    </>
  )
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

function Resultados({ espacios, busqueda }) {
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
