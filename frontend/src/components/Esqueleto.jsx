// Tarjetas grises animadas mientras se carga algo. El texto lo leen los lectores de pantalla.
export default function Esqueleto({ texto = 'Cargando…', tarjetas = 2 }) {
  return (
    <div className="esqueleto" role="status">
      <span className="sr-only">{texto}</span>
      {Array.from({ length: tarjetas }, (_, i) => (
        <div key={i} className="card esqueleto" aria-hidden="true">
          <div className="esqueleto-linea titulo" />
          <div className="esqueleto-linea" />
          <div className="esqueleto-linea corta" />
        </div>
      ))}
    </div>
  )
}
