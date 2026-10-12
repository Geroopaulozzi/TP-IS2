import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { getHealth } from '../services/api.js'

export default function InicioPage() {
  // 'cargando' | 'ok' | 'error'
  const [estadoApi, setEstadoApi] = useState('cargando')

  useEffect(() => {
    getHealth()
      .then(() => setEstadoApi('ok'))
      .catch(() => setEstadoApi('error'))
  }, [])

  return (
    <>
      <h1>Reserva de espacios</h1>
      <p className="muted">
        Buscá y reservá aulas, laboratorios y salas de estudio de la facultad.
      </p>

      <div className="card">
        <h2>Estado del sistema</h2>
        {estadoApi === 'cargando' && <p>Conectando con el servidor…</p>}
        {estadoApi === 'ok' && <p className="ok">Servidor conectado.</p>}
        {estadoApi === 'error' && (
          <p className="error">
            No se pudo conectar con el servidor. ¿Está levantado el backend en el puerto 8010?
          </p>
        )}
      </div>

      <Link to="/buscar" className="btn">Buscar aulas</Link>
    </>
  )
}
