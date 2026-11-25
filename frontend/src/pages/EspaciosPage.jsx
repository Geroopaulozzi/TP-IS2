import { Plus, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'

import Campo from '../components/Campo.jsx'
import Esqueleto from '../components/Esqueleto.jsx'
import EstadoVacio from '../components/EstadoVacio.jsx'
import { useAvisos } from '../context/AvisosContext.jsx'
import { useSesion } from '../context/SesionContext.jsx'
import { crearEspacio, getEquipamiento, getEspacios, getSedes, modificarEspacio } from '../services/api.js'
import { NOMBRE_TIPO } from '../services/espacios.js'

const VACIO = { nombre: '', tipo: 'aula', capacidad: '', sede_id: '', equipamiento_ids: [] }

function datosDe(espacio) {
  return {
    nombre: espacio.nombre,
    tipo: espacio.tipo,
    capacidad: String(espacio.capacidad),
    sede_id: String(espacio.sede.id),
    equipamiento_ids: espacio.equipamiento.map((e) => String(e.id)),
  }
}

function erroresDe(datos) {
  const errores = {}
  if (!datos.nombre.trim()) errores.nombre = 'Indicá el nombre.'
  if (!(Number(datos.capacidad) > 0)) errores.capacidad = 'La capacidad tiene que ser mayor a 0.'
  if (!datos.sede_id) errores.sede_id = 'Elegí la sede.'
  return errores
}

// Gestión de espacios del administrador: dar de alta aulas, laboratorios y salas, y
// modificarlas. No se pueden borrar, para no perder el historial de reservas.
export default function EspaciosPage() {
  const { permisos } = useSesion()
  const puede = Boolean(permisos?.gestiona_espacios)
  const avisar = useAvisos()
  const [espacios, setEspacios] = useState(null)
  const [sedes, setSedes] = useState([])
  const [equipos, setEquipos] = useState([])
  const [error, setError] = useState(null)
  // null: sin formulario abierto; { id: null }: alta; { id }: modificación de ese espacio
  const [editando, setEditando] = useState(null)
  const [datos, setDatos] = useState(VACIO)
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (!puede) return
    Promise.all([getEspacios(), getSedes(), getEquipamiento()])
      .then(([e, s, q]) => {
        setEspacios(e)
        setSedes(s)
        setEquipos(q)
      })
      .catch((e) => setError(e.message))
  }, [puede])

  if (!puede) {
    return (
      <>
        <h1>Espacios</h1>
        <EstadoVacio icono={ShieldAlert} titulo="Sin acceso">
          <span role="alert">Esta pantalla es solo para el administrador.</span>
        </EstadoVacio>
      </>
    )
  }

  function abrir(espacio) {
    setEditando({ id: espacio?.id ?? null })
    setDatos(espacio ? datosDe(espacio) : VACIO)
    setErrores({})
  }

  function cambiar(e) {
    setDatos({ ...datos, [e.target.name]: e.target.value })
  }

  function cambiarEquipo(e) {
    const { value, checked } = e.target
    const ids = datos.equipamiento_ids.filter((id) => id !== value)
    setDatos({ ...datos, equipamiento_ids: checked ? [...ids, value] : ids })
  }

  async function guardar(e) {
    e.preventDefault()
    const encontrados = erroresDe(datos)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return
    const cuerpo = {
      nombre: datos.nombre.trim(),
      tipo: datos.tipo,
      capacidad: Number(datos.capacidad),
      sede_id: Number(datos.sede_id),
      equipamiento_ids: datos.equipamiento_ids.map(Number),
    }
    setGuardando(true)
    try {
      if (editando.id === null) {
        const creado = await crearEspacio(cuerpo)
        setEspacios([...espacios, creado])
        avisar({ ok: true, texto: `${creado.nombre} creado.` })
      } else {
        const actualizado = await modificarEspacio(editando.id, cuerpo)
        setEspacios(espacios.map((x) => (x.id === actualizado.id ? actualizado : x)))
        avisar({ ok: true, texto: `${actualizado.nombre} modificado.` })
      }
      setEditando(null)
    } catch (err) {
      avisar({ ok: false, texto: err.message })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      <h1>Espacios</h1>
      <p className="muted">
        Aulas, laboratorios y salas que se pueden reservar. Se pueden crear y modificar, pero no
        borrar, para no perder sus reservas.
      </p>

      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {!espacios && !error && <Esqueleto texto="Cargando espacios…" tarjetas={3} />}

      {espacios && (
        <>
          {editando ? (
            <form className="card" onSubmit={guardar} noValidate aria-label="Datos del espacio">
              <h2>{editando.id === null ? 'Nuevo espacio' : 'Modificar espacio'}</h2>
              <Campo id="nombre" label="Nombre *" error={errores.nombre}>
                <input id="nombre" name="nombre" value={datos.nombre} onChange={cambiar} maxLength={100} />
              </Campo>
              <Campo id="tipo" label="Tipo *">
                <select id="tipo" name="tipo" value={datos.tipo} onChange={cambiar}>
                  {Object.entries(NOMBRE_TIPO).map(([valor, nombre]) => (
                    <option key={valor} value={valor}>{nombre}</option>
                  ))}
                </select>
              </Campo>
              <Campo id="sede_id" label="Sede *" error={errores.sede_id}>
                <select id="sede_id" name="sede_id" value={datos.sede_id} onChange={cambiar}>
                  <option value="">Elegí una sede</option>
                  {sedes.map((s) => <option key={s.id} value={String(s.id)}>{s.nombre}</option>)}
                </select>
              </Campo>
              <Campo id="capacidad" label="Capacidad *" error={errores.capacidad}>
                <input id="capacidad" name="capacidad" type="number" min="1" value={datos.capacidad} onChange={cambiar} />
              </Campo>
              {equipos.length > 0 && (
                <fieldset className="field equipos chips-elegir">
                  <legend>Equipamiento</legend>
                  {equipos.map((q) => (
                    <label key={q.id} className="chip">
                      <input
                        type="checkbox"
                        value={String(q.id)}
                        checked={datos.equipamiento_ids.includes(String(q.id))}
                        onChange={cambiarEquipo}
                      />
                      {q.nombre}
                    </label>
                  ))}
                </fieldset>
              )}
              <div className="acciones">
                <button type="submit" className="btn" disabled={guardando}>
                  {guardando ? 'Guardando…' : 'Guardar'}
                </button>
                <button type="button" className="btn btn-secundario" onClick={() => setEditando(null)}>
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <button type="button" className="btn" onClick={() => abrir(null)}>
              <Plus size={18} aria-hidden="true" />
              Nuevo espacio
            </button>
          )}

          <ul className="usuarios espacios-lista">
            {espacios.map((x) => (
              <li key={x.id} className="card usuario-fila">
                <div>
                  <strong>{x.nombre}</strong>
                  <div className="muted">
                    {NOMBRE_TIPO[x.tipo]} · {x.sede.nombre} · {x.capacidad} personas
                    {x.equipamiento.length > 0 && ` · ${x.equipamiento.map((q) => q.nombre).join(', ')}`}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secundario btn-chico"
                  onClick={() => abrir(x)}
                  aria-label={`Modificar ${x.nombre}`}
                >
                  Modificar
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
