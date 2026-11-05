// Los filtros de la búsqueda (HU-03, HU-04): leerlos de la URL, validarlos y recuperar la
// última búsqueda. La búsqueda vive en la URL (/buscar?fecha=...&hora_inicio=...), así al
// volver de una reserva o al recargar la página siguen los mismos resultados.
import { erroresFranja, yaPaso } from './horarios.js'
import { leerUltimaBusqueda } from './ultimaBusqueda.js'

export const OBLIGATORIOS = ['fecha', 'hora_inicio', 'hora_fin']
export const FILTROS_VACIOS = {
  fecha: '',
  hora_inicio: '',
  hora_fin: '',
  capacidad_min: '',
  sede_id: '',
  tipo: '',
  equipamiento: [],
}

const esId = (valor) => /^\d+$/.test(valor)
const esCapacidad = (valor) => /^\d+$/.test(valor) && Number(valor) > 0

// Los filtros de la URL. Los opcionales que no son válidos (una URL editada a mano o vieja)
// se descartan y se busca sin ellos. `tipos` son los que el rol puede reservar.
export function leerFiltros(params, tipos) {
  const filtros = { ...FILTROS_VACIOS, equipamiento: params.getAll('equipamiento').filter(esId) }
  for (const clave of Object.keys(FILTROS_VACIOS)) {
    if (clave !== 'equipamiento') filtros[clave] = params.get(clave) ?? ''
  }
  if (!esCapacidad(filtros.capacidad_min)) filtros.capacidad_min = ''
  if (!esId(filtros.sede_id)) filtros.sede_id = ''
  if (!tipos.includes(filtros.tipo)) filtros.tipo = ''
  return filtros
}

export const faltanObligatorios = (filtros) => OBLIGATORIOS.some((clave) => !filtros[clave])

// Sin búsqueda en la URL (se entró desde la barra o se volvió de una reserva) se recupera la
// última. Si su fecha ya pasó, se conservan los filtros y se pide una fecha nueva.
export function busquedaInicial(params) {
  const guardada = leerUltimaBusqueda()
  if (params.size > 0 || !guardada) return params
  const recuperada = new URLSearchParams(guardada)
  if (yaPaso(recuperada.get('fecha') ?? '', recuperada.get('hora_inicio') ?? '')) {
    OBLIGATORIOS.forEach((clave) => recuperada.delete(clave))
  }
  return recuperada
}

// Errores por campo antes de buscar. La capacidad vacía no es error: se busca sin ese filtro.
export function validarBusqueda(filtros) {
  const errores = erroresFranja(filtros)
  if (filtros.capacidad_min && !esCapacidad(filtros.capacidad_min)) {
    errores.capacidad_min = 'Tiene que ser un número mayor a 0.'
  }
  return errores
}

// Cuántos filtros opcionales hay activos, para "Más filtros (n)" en el celular
export function filtrosActivos({ capacidad_min, sede_id, tipo, equipamiento }) {
  return [capacidad_min, sede_id, tipo].filter(Boolean).length + equipamiento.length
}

// Atajos para elegir la fecha y la franja con un toque (sobre todo en el celular)
export const ATAJOS_FECHA = [
  { nombre: 'Hoy', dias: 0 },
  { nombre: 'Mañana', dias: 1 },
  { nombre: 'Pasado mañana', dias: 2 },
]

export const FRANJAS = [
  { nombre: 'Por la mañana', desde: '08:00', hasta: '12:00' },
  { nombre: 'Por la tarde', desde: '14:00', hasta: '18:00' },
  { nombre: 'Por la noche', desde: '18:00', hasta: '22:00' },
]

// Los mismos filtros, sin los opcionales (para "Quitar filtros")
export function sinOpcionales({ fecha, hora_inicio, hora_fin }) {
  return { ...FILTROS_VACIOS, fecha, hora_inicio, hora_fin }
}
