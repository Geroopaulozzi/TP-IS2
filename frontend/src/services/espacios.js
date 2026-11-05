import { BookOpen, FlaskConical, Library, Monitor, Projector, School, Wrench } from 'lucide-react'

// Nombres para mostrar de los tipos de espacio que manda la API
export const NOMBRE_TIPO = {
  aula: 'Aula',
  laboratorio: 'Laboratorio',
  sala_estudio: 'Sala de estudio',
  espacio_lectura: 'Espacio de lectura',
}

// Ícono de cada tipo de espacio (el color sale de la clase tipo-<tipo> en styles.css)
export const ICONO_TIPO = {
  aula: School,
  laboratorio: FlaskConical,
  sala_estudio: BookOpen,
  espacio_lectura: Library,
}

// Ícono de cada equipo, por nombre; uno genérico para los que no están acá
const ICONO_EQUIPO = { Proyector: Projector, PCs: Monitor }

export function iconoEquipo(nombre) {
  return ICONO_EQUIPO[nombre] ?? Wrench
}
