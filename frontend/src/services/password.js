// Reglas de contraseña (HU-14), para mostrarlas mientras se escribe.
// Son las mismas que REGLAS_PASSWORD en backend/app/core/seguridad.py: el que decide
// es el backend, esto es solo para ayudar. Si cambian allá, cambiarlas acá también.
export const LARGO_MINIMO_PASSWORD = 8

export const REGLAS_PASSWORD = [
  { texto: `Al menos ${LARGO_MINIMO_PASSWORD} caracteres`, cumple: (p) => p.length >= LARGO_MINIMO_PASSWORD },
  { texto: 'Una mayúscula', cumple: (p) => /\p{Lu}/u.test(p) },
  { texto: 'Una minúscula', cumple: (p) => /\p{Ll}/u.test(p) },
  { texto: 'Un número', cumple: (p) => /\p{N}/u.test(p) },
  { texto: 'Un carácter especial (por ejemplo ! . _ -)', cumple: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
]

export function cumpleReglas(password) {
  return REGLAS_PASSWORD.every((regla) => regla.cumple(password))
}

// Error de una contraseña nueva con su "repetir", o null si está bien (registro y restablecer)
export function errorPasswordNueva(password, repetir) {
  if (!cumpleReglas(password)) return 'La contraseña no cumple los requisitos.'
  if (password !== repetir) return 'Las contraseñas no coinciden.'
  return null
}
