import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Projector, Wrench } from 'lucide-react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Avatar, { iniciales } from '../src/components/Avatar.jsx'
import { AvisosProvider, useAvisos } from '../src/context/AvisosContext.jsx'
import { iconoEquipo } from '../src/services/espacios.js'
import { fechaEnDias, nombreDia } from '../src/services/horarios.js'
import { usarHoraFija } from './helpers.jsx'

usarHoraFija()

function BotonQueAvisa({ aviso }) {
  const avisar = useAvisos()
  return <button onClick={() => avisar(aviso)}>Avisar</button>
}

describe('notificaciones flotantes', () => {
  afterEach(() => vi.useRealTimers())

  it('aparecen y se van solas a los 5 segundos', async () => {
    render(
      <AvisosProvider>
        <BotonQueAvisa aviso={{ ok: true, texto: 'Reserva cancelada' }} />
      </AvisosProvider>,
    )
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] })

    act(() => screen.getByRole('button', { name: 'Avisar' }).click())
    expect(screen.getByRole('status')).toHaveTextContent('Reserva cancelada')

    act(() => vi.advanceTimersByTime(5000))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('las de error usan role="alert" y se pueden cerrar a mano', async () => {
    render(
      <AvisosProvider>
        <BotonQueAvisa aviso={{ ok: false, texto: 'No se pudo cancelar' }} />
      </AvisosProvider>,
    )
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Avisar' }))
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cancelar')

    await user.click(screen.getByRole('button', { name: 'Cerrar aviso' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('piezas chicas', () => {
  it('las iniciales toman las dos primeras palabras', () => {
    expect(iniciales('Laura Gómez')).toBe('LG')
    expect(iniciales('Centro de Estudiantes')).toBe('CD')
    expect(iniciales('Administración')).toBe('A')
    render(<Avatar nombre="Martín Pérez" />)
    expect(screen.getByText('MP')).toBeInTheDocument()
  })

  it('cada equipo tiene su ícono, y uno genérico si no se conoce', () => {
    expect(iconoEquipo('Proyector')).toBe(Projector)
    expect(iconoEquipo('Pizarrón inteligente')).toBe(Wrench)
  })

  it('el día de la agenda dice "Hoy", "Mañana" o la fecha', () => {
    // "Hoy" es el lunes 2/11/2026
    expect(fechaEnDias(0)).toBe('2026-11-02')
    expect(nombreDia('2026-11-02')).toBe('Hoy')
    expect(nombreDia('2026-11-03')).toBe('Mañana')
    expect(nombreDia('2026-11-05')).toBe('Jue 5/11')
  })
})
