// Fechas y horarios de las reservas: de 8:00 a 23:00 en bloques de 30 minutos (reglas del backlog).
// Son las mismas que HORA_APERTURA, HORA_CIERRE y MINUTOS_BLOQUE de backend/app/services/disponibilidad.py.
export const HORA_APERTURA = 8
export const HORA_CIERRE = 23
export const MINUTOS_BLOQUE = 30

const MINUTOS_POR_HORA = 60

function dosDigitos(n) {
  return String(n).padStart(2, '0')
}

// ['08:00', '08:30', ..., '23:00']
const CANTIDAD_HORARIOS = ((HORA_CIERRE - HORA_APERTURA) * MINUTOS_POR_HORA) / MINUTOS_BLOQUE + 1
export const HORARIOS = Array.from({ length: CANTIDAD_HORARIOS }, (_, i) => {
  const minutos = HORA_APERTURA * MINUTOS_POR_HORA + i * MINUTOS_BLOQUE
  return `${dosDigitos(Math.floor(minutos / MINUTOS_POR_HORA))}:${dosDigitos(minutos % MINUTOS_POR_HORA)}`
})

// Para "desde" no tiene sentido 23:00, y para "hasta" no tiene sentido 8:00
export const HORARIOS_INICIO = HORARIOS.slice(0, -1)
export const HORARIOS_FIN = HORARIOS.slice(1)

// Fecha local en formato 'YYYY-MM-DD', el que usan el <input type="date"> y la API
export function fechaISO(fecha = new Date()) {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`
}

export function horaActual(fecha = new Date()) {
  return `${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())}`
}

// '2026-11-03' -> 'mar 3/11'
export function fechaCorta(iso) {
  const [anio, mes, dia] = iso.split('-').map(Number)
  const diaSemana = new Date(anio, mes - 1, dia)
    .toLocaleDateString('es-AR', { weekday: 'short' })
    .replace('.', '')
  return `${diaSemana} ${dia}/${mes}`
}

// '08:00' -> '8:00'
export function horaCorta(hora) {
  return hora.replace(/^0/, '')
}

// '2026-11-03' -> 'martes'. Para "todos los martes": sábado y domingo pasan a plural.
export function diaSemanaPlural(iso) {
  const [anio, mes, dia] = iso.split('-').map(Number)
  const nombre = new Date(anio, mes - 1, dia).toLocaleDateString('es-AR', { weekday: 'long' })
  return nombre.endsWith('o') ? `${nombre}s` : nombre
}

// '10:00:00' (como lo manda la API) -> '10:00'
export function hhmm(hora) {
  return hora.slice(0, 5)
}

// '08:00:00' (como lo manda la API) -> '8:00', para mostrar
export function horaLegible(hora) {
  return horaCorta(hhmm(hora))
}

// '2026-11-03' -> 'Mar 3/11', para el principio de una línea
export function fechaTitulo(iso) {
  const texto = fechaCorta(iso)
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

// Si la fecha (y, si es hoy, la hora) ya pasó
export function yaPaso(fecha, hora) {
  return fecha < fechaISO() || (fecha === fechaISO() && hora <= horaActual())
}

// Errores de fecha y horario de una búsqueda o una reserva, por campo. Mismas reglas
// que el backend, para marcar el campo antes de enviar (HU-03, HU-06).
export function erroresFranja({ fecha, hora_inicio, hora_fin }) {
  const errores = {}
  if (!fecha) errores.fecha = 'Elegí una fecha.'
  else if (fecha < fechaISO()) errores.fecha = 'La fecha ya pasó.'
  if (!hora_inicio) errores.hora_inicio = 'Elegí la hora de inicio.'
  else if (fecha === fechaISO() && hora_inicio <= horaActual()) errores.hora_inicio = 'Ese horario ya pasó.'
  if (!hora_fin) errores.hora_fin = 'Elegí la hora de fin.'
  else if (hora_inicio && hora_fin <= hora_inicio) errores.hora_fin = 'Tiene que ser después de la hora de inicio.'
  return errores
}

// Fecha de dentro de `dias` días, en formato 'YYYY-MM-DD' (0 = hoy, 1 = mañana)
export function fechaEnDias(dias) {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() + dias)
  return fechaISO(fecha)
}

// Título de un día en la agenda: 'Hoy', 'Mañana' o 'Mar 3/11'
export function nombreDia(iso) {
  if (iso === fechaEnDias(0)) return 'Hoy'
  if (iso === fechaEnDias(1)) return 'Mañana'
  return fechaTitulo(iso)
}
