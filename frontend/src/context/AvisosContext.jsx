import { CheckCircle2, AlertCircle, X } from 'lucide-react'
import { createContext, useCallback, useContext, useState } from 'react'

const AvisosContext = createContext(null)

// Cuánto queda a la vista una notificación antes de irse sola
const DURACION_AVISO_MS = 5000

// Notificaciones flotantes ("Reserva cancelada ✓") que se van solas.
// Uso: const avisar = useAvisos(); avisar({ ok: true, texto: '...' })
export function AvisosProvider({ children }) {
  const [avisos, setAvisos] = useState([])

  const cerrar = useCallback((id) => setAvisos((actuales) => actuales.filter((a) => a.id !== id)), [])

  const avisar = useCallback(
    ({ ok, texto }) => {
      const id = `${Date.now()}-${Math.random()}`
      setAvisos((actuales) => [...actuales, { id, ok, texto }])
      setTimeout(() => cerrar(id), DURACION_AVISO_MS)
    },
    [cerrar],
  )

  return (
    <AvisosContext.Provider value={avisar}>
      {children}
      <div className="avisos">
        {avisos.map(({ id, ok, texto }) => {
          const Icono = ok ? CheckCircle2 : AlertCircle
          return (
            <div key={id} className={`toast ${ok ? 'toast-ok' : 'toast-error'}`} role={ok ? 'status' : 'alert'}>
              <Icono size={20} className="icono" aria-hidden="true" />
              <span>{texto}</span>
              <button type="button" onClick={() => cerrar(id)} aria-label="Cerrar aviso">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </AvisosContext.Provider>
  )
}

export function useAvisos() {
  return useContext(AvisosContext)
}
