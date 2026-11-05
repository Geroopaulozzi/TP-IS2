// Fechas y horarios de las reservas: de 8:00 a 23:00 en bloques de 30 minutos (reglas del backlog).

function dosDigitos(n) {
  return String(n).padStart(2, '0')
}

// ['08:00', '08:30', ..., '23:00']
export const HORARIOS = Array.from({ length: 31 }, (_, i) => {
  const minutos = 8 * 60 + i * 30
  return `${dosDigitos(Math.floor(minutos / 60))}:${dosDigitos(minutos % 60)}`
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
