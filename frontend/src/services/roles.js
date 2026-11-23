// Nombres para mostrar de los roles que manda la API, en el orden en que se ofrecen
export const NOMBRE_ROL = {
  docente: 'Docente',
  alumno: 'Alumno',
  centro_estudiantes: 'Centro de estudiantes',
  admin: 'Administrador',
}

// Pantalla de inicio después de entrar: la búsqueda, o las reservas para quien no reserva (admin)
export function pantallaInicio(permisos) {
  return permisos?.hace_reservas === false ? '/mis-reservas' : '/buscar'
}

// Cómo se llama la sección de reservas: el admin ve las de todos
export function nombreReservas(permisos) {
  return permisos?.ve_todas_las_reservas ? 'Reservas' : 'Mis reservas'
}
