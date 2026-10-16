import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { useSesion } from '../context/SesionContext.jsx'
import { buscarEspacios, getEquipamiento, getSedes } from '../services/api.js'
import { NOMBRE_TIPO } from '../services/espacios.js'
import {
  HORARIOS_FIN,
  HORARIOS_INICIO,
  fechaCorta,
  fechaISO,
  horaActual,
  horaCorta,
} from '../services/horarios.js'

const OBLIGATORIOS = ['fecha', 'hora_inicio', 'hora_fin']
const VACIO = { fecha: '', hora_inicio: '', hora_fin: '', capacidad_min: '', sede_id: '', tipo: '', equipamiento: [] }

// La búsqueda vive en la URL (?fecha=...&hora_inicio=...): así al volver de una reserva
// o al recargar la página siguen los mismos resultados.
function leerFiltros(params) {
  const filtros = { ...VACIO, equipamiento: params.getAll('equipamiento') }
  for (const clave of Object.keys(VACIO)) {
    if (clave !== 'equipamiento') filtros[clave] = params.get(clave) ?? ''
  }
  return filtros
}

// Mismas reglas que el backend, para marcar el campo antes de buscar (HU-03)
function validar({ fecha, hora_inicio, hora_fin }) {
  const errores = {}
  if (!fecha) errores.fecha = 'Elegí una fecha.'
  else if (fecha < fechaISO()) errores.fecha = 'La fecha ya pasó.'
  if (!hora_inicio) errores.hora_inicio = 'Elegí la hora de inicio.'
  else if (fecha === fechaISO() && hora_inicio <= horaActual()) errores.hora_inicio = 'Ese horario ya pasó.'
  if (!hora_fin) errores.hora_fin = 'Elegí la hora de fin.'
  else if (hora_inicio && hora_fin <= hora_inicio) errores.hora_fin = 'Tiene que ser después de la hora de inicio.'
  return errores
}

export default function BusquedaPage() {
  const { permisos } = useSesion()
  const [params, setParams] = useSearchParams()
  const [filtros, setFiltros] = useState(() => leerFiltros(params))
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
  }, [])

  // Cada vez que cambia la búsqueda en la URL, se consulta la API
  useEffect(() => {
    const busqueda = leerFiltros(params)
    if (OBLIGATORIOS.some((clave) => !busqueda[clave])) return
    setBuscando(true)
    setError(null)
    buscarEspacios(busqueda)
      .then((espacios) => setResultado({ espacios, busqueda }))
      .catch((e) => {
        setResultado(null)
        setError(e.message)
      })
      .finally(() => setBuscando(false))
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
    if (Object.keys(encontrados).length > 0) return
    const nuevos = new URLSearchParams()
    for (const [clave, valor] of Object.entries(filtros)) {
      if (Array.isArray(valor)) valor.forEach((v) => nuevos.append(clave, v))
      else if (valor) nuevos.set(clave, valor)
    }
    setParams(nuevos)
  }

  // Cuántos filtros opcionales hay activos, para "Más filtros (n)" en el celular
  const activos =
    [filtros.capacidad_min, filtros.sede_id, filtros.tipo].filter(Boolean).length +
    filtros.equipamiento.length
  const tipos = permisos?.tipos_reservables ?? []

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
          <Campo id="capacidad_min" label="Capacidad mínima">
            <input
              id="capacidad_min"
              name="capacidad_min"
              type="number"
              min="1"
              inputMode="numeric"
              value={filtros.capacidad_min}
              onChange={cambiar}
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
