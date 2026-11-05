import { Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'

import { HORARIOS_FIN, HORARIOS_INICIO, erroresFranja, fechaISO, horaCorta } from '../services/horarios.js'
import Campo from './Campo.jsx'

// El motivo del docente se elige de esta lista (HU-06)
export const MOTIVOS = ['Clase especial', 'Parcial', 'Recuperatorio', 'Otro']

// Mismas reglas que el backend, para marcar el campo antes de enviar (HU-06, HU-11)
export function validarReserva(datos, requiereCatedra) {
  const { catedra, motivo } = datos
  const errores = erroresFranja(datos)
  if (requiereCatedra && !catedra.trim()) errores.catedra = 'Indicá la cátedra.'
  if (!motivo.trim()) errores.motivo = 'Indicá el motivo.'
  return errores
}

// Formulario de fecha, horario, cátedra y motivo. Lo usan la nueva reserva y la de modificar.
// `conflicto` marca los horarios cuando el backend respondió que se pisan con otra reserva.
export default function FormularioReserva({
  datos,
  onCambiar,
  requiereCatedra,
  errores,
  error,
  conflicto,
  onEnviar,
  enviando,
  textoEnviar,
  textoEnviando,
  cancelarA,
  children,
}) {
  function cambiar(evento) {
    onCambiar({ ...datos, [evento.target.name]: evento.target.value })
  }

  return (
    <form onSubmit={onEnviar} noValidate>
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
      {requiereCatedra ? (
        // El docente elige el motivo de la lista: con chips se ve todo y se elige con un toque
        <fieldset className="field chips-elegir" aria-invalid={Boolean(errores.motivo)}>
          <legend>Motivo *</legend>
          {MOTIVOS.map((m) => (
            <label key={m} className="chip">
              <input type="radio" name="motivo" value={m} checked={datos.motivo === m} onChange={cambiar} />
              {m}
            </label>
          ))}
          {errores.motivo && <small className="error-campo">{errores.motivo}</small>}
        </fieldset>
      ) : (
        <Campo id="motivo" label="Motivo *" error={errores.motivo}>
          <input
            id="motivo"
            name="motivo"
            value={datos.motivo}
            onChange={cambiar}
            aria-invalid={Boolean(errores.motivo)}
          />
        </Campo>
      )}

      {/* Campos extra de cada pantalla (por ejemplo, repetir todas las semanas) */}
      {children}

      <div className="acciones">
        <button type="submit" className="btn" disabled={enviando}>
          {enviando && <Loader2 size={18} className="girando" aria-hidden="true" />}
          {enviando ? textoEnviando : textoEnviar}
        </button>
        <Link to={cancelarA} className="btn btn-secundario">Cancelar</Link>
      </div>
    </form>
  )
}

