import { useEffect, useId } from 'react'

// Diálogo para confirmar una acción que no se puede deshacer (por ejemplo, cancelar una reserva).
// El foco arranca en "volver", así un Enter apurado no confirma; Escape también vuelve.
export default function Confirmar({ titulo, children, confirmar, volver, onConfirmar, onVolver, ocupado }) {
  const idTitulo = useId()

  useEffect(() => {
    function alApretar(evento) {
      if (evento.key === 'Escape') onVolver()
    }
    document.addEventListener('keydown', alApretar)
    return () => document.removeEventListener('keydown', alApretar)
  }, [onVolver])

  return (
    <div className="dialogo-fondo">
      <div className="card dialogo" role="dialog" aria-modal="true" aria-labelledby={idTitulo}>
        <h2 id={idTitulo}>{titulo}</h2>
        {children}
        <div className="acciones">
          <button type="button" className="btn btn-peligro" onClick={onConfirmar} disabled={ocupado}>
            {confirmar}
          </button>
          <button type="button" className="btn btn-secundario" onClick={onVolver} autoFocus>
            {volver}
          </button>
        </div>
      </div>
    </div>
  )
}
