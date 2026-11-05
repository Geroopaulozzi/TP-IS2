// Círculo con las iniciales: "Laura Gómez" -> "LG"
export function iniciales(nombre) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((palabra) => palabra[0].toUpperCase())
    .join('')
}

export default function Avatar({ nombre }) {
  return <span className="avatar" aria-hidden="true">{iniciales(nombre)}</span>
}
