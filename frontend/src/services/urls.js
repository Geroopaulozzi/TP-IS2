// Un objeto como parámetros de URL: las listas se repiten (equipamiento=1&equipamiento=2)
// y los valores vacíos no se mandan.
export function aParams(objeto) {
  const params = new URLSearchParams()
  for (const [clave, valor] of Object.entries(objeto)) {
    if (Array.isArray(valor)) valor.forEach((v) => params.append(clave, v))
    else if (valor !== '' && valor !== null && valor !== undefined) params.append(clave, valor)
  }
  return params
}
