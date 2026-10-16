// Reglas de contraseña (HU-14), para mostrarlas mientras se escribe.
// Son las mismas que REGLAS_PASSWORD en backend/app/core/seguridad.py: el que decide
// es el backend, esto es solo para ayudar. Si cambian allá, cambiarlas acá también.
export const REGLAS_PASSWORD = [
  { texto: 'Al menos 8 caracteres', cumple: (p) => p.length >= 8 },
  { texto: 'Una mayúscula', cumple: (p) => /\p{Lu}/u.test(p) },
  { texto: 'Una minúscula', cumple: (p) => /\p{Ll}/u.test(p) },
  { texto: 'Un número', cumple: (p) => /\p{N}/u.test(p) },
  { texto: 'Un carácter especial (por ejemplo ! . _ -)', cumple: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
]

export function cumpleReglas(password) {
  return REGLAS_PASSWORD.every((regla) => regla.cumple(password))
}
