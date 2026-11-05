import { CalendarCheck, Search, ShieldCheck, Smartphone } from 'lucide-react'

// Panel de la izquierda del login y el registro, solo en PC (en el celular se oculta)
export default function PanelBienvenida() {
  return (
    <aside className="acceso-panel" aria-hidden="true">
      <CalendarCheck size={40} />
      <h2>Reservá aulas y salas de la facultad en segundos</h2>
      <p>Buscá un espacio libre, reservalo y gestioná tus reservas desde un solo lugar.</p>
      <ul>
        <li><Search size={20} /> Buscá por fecha, horario, capacidad y equipamiento</li>
        <li><ShieldCheck size={20} /> Sin choques: el sistema bloquea los horarios ocupados</li>
        <li><Smartphone size={20} /> Desde la compu o desde el celular</li>
      </ul>
    </aside>
  )
}
