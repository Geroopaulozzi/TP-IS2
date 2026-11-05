import { ChevronDown, ChevronUp, Loader2, Moon, Search, Sun, Sunset } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import Campo from '../components/Campo.jsx'
import Esqueleto from '../components/Esqueleto.jsx'
import ResultadosBusqueda from '../components/ResultadosBusqueda.jsx'
import { useSesion } from '../context/SesionContext.jsx'
import { buscarEspacios, getEquipamiento, getSedes, getToken } from '../services/api.js'
import { NOMBRE_TIPO, iconoEquipo } from '../services/espacios.js'
import {
  ATAJOS_FECHA,
  FRANJAS,
  busquedaInicial,
  faltanObligatorios,
  filtrosActivos,
  leerFiltros,
  sinOpcionales,
  validarBusqueda,
} from '../services/filtrosBusqueda.js'
import { HORARIOS_FIN, HORARIOS_INICIO, fechaEnDias, fechaISO, horaCorta } from '../services/horarios.js'

// Ícono de cada franja horaria de los atajos
const ICONO_FRANJA = { 'Por la mañana': Sun, 'Por la tarde': Sunset, 'Por la noche': Moon }
import { guardarUltimaBusqueda } from '../services/ultimaBusqueda.js'
import { aParams } from '../services/urls.js'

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
    if (faltanObligatorios(busqueda)) return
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
    const encontrados = validarBusqueda(filtros)
    setErrores(encontrados)
    // En el celular, si el error está en un filtro plegado, se despliegan para que se vea
    if (encontrados.capacidad_min) setVerFiltros(true)
    if (Object.keys(encontrados).length > 0) return
    setParams(aParams(filtros))
  }

  function quitarFiltros() {
    const sinFiltros = sinOpcionales(filtros)
    setFiltros(sinFiltros)
    setParams(aParams(sinFiltros))
  }

  const activos = filtrosActivos(filtros)

  return (
    <>
      <h1>Buscar aulas</h1>
      <form className="card busqueda" onSubmit={enviar} noValidate>
        {/* Atajos: fecha y franja con un toque */}
        <div className="atajos" role="group" aria-label="Fecha rápida">
          {ATAJOS_FECHA.map(({ nombre, dias }) => {
            const fecha = fechaEnDias(dias)
            return (
              <button
                key={nombre}
                type="button"
                className="chip"
                aria-pressed={filtros.fecha === fecha}
                onClick={() => setFiltros({ ...filtros, fecha })}
              >
                {nombre}
              </button>
            )
          })}
        </div>
        <div className="atajos" role="group" aria-label="Franja rápida">
          {FRANJAS.map(({ nombre, desde, hasta }) => {
            const Icono = ICONO_FRANJA[nombre]
            return (
              <button
                key={nombre}
                type="button"
                className="chip"
                aria-pressed={filtros.hora_inicio === desde && filtros.hora_fin === hasta}
                onClick={() => setFiltros({ ...filtros, hora_inicio: desde, hora_fin: hasta })}
              >
                <Icono size={16} aria-hidden="true" />
                {nombre}
              </button>
            )
          })}
        </div>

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
          Más filtros{activos > 0 && ` (${activos})`}
          {verFiltros ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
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
            <fieldset className="field equipos chips-elegir">
              <legend>Equipamiento</legend>
              {equipos.map((e) => {
                const Icono = iconoEquipo(e.nombre)
                return (
                  <label key={e.id} className="chip">
                    <input
                      type="checkbox"
                      value={String(e.id)}
                      checked={filtros.equipamiento.includes(String(e.id))}
                      onChange={cambiarEquipo}
                    />
                    <Icono size={16} aria-hidden="true" />
                    {e.nombre}
                  </label>
                )
              })}
            </fieldset>
          )}
        </div>

        <button type="submit" className="btn btn-block" disabled={buscando}>
          {buscando ? <Loader2 size={18} className="girando" aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
          {buscando ? 'Buscando…' : 'Buscar'}
        </button>
      </form>

      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {buscando && !resultado && <Esqueleto texto="Buscando espacios libres…" tarjetas={3} />}
      {resultado && (
        <ResultadosBusqueda {...resultado} onQuitarFiltros={filtrosActivos(resultado.busqueda) > 0 ? quitarFiltros : null} />
      )}
    </>
  )
}
