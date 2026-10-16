import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { vi } from 'vitest'

import { ALUMNO, DOCENTE, conSesion, mockApi, mostrar, parametrosDe } from './helpers.jsx'

const AULA_101 = {
  id: 1,
  nombre: 'Aula 101',
  tipo: 'aula',
  capacidad: 40,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [{ id: 2, nombre: 'Proyector' }],
}
const LAB_1 = {
  id: 5,
  nombre: 'Laboratorio de Computación 1',
  tipo: 'laboratorio',
  capacidad: 30,
  sede: { id: 3, nombre: 'Paseo Colón' },
  equipamiento: [{ id: 1, nombre: 'PCs' }, { id: 2, nombre: 'Proyector' }],
}

function backend({ sesion = DOCENTE, espacios = [AULA_101, LAB_1], busqueda } = {}) {
  return mockApi({
    ...conSesion(sesion),
    'GET /sedes': { json: [{ id: 1, nombre: 'Ciudad Universitaria' }, { id: 3, nombre: 'Paseo Colón' }] },
    'GET /equipamiento': { json: [{ id: 1, nombre: 'PCs' }, { id: 2, nombre: 'Proyector' }] },
    'GET /espacios/disponibles': busqueda ?? { json: espacios },
  })
}

async function abrir(ruta = '/buscar', sesion = DOCENTE) {
  mostrar(ruta, { token: sesion.token })
  await screen.findByRole('heading', { name: 'Buscar aulas' })
  return userEvent.setup()
}

async function completar(user, { fecha = '2026-11-03', desde = '10:00', hasta = '12:00' } = {}) {
  fireEvent.change(screen.getByLabelText('Fecha *'), { target: { value: fecha } })
  if (desde) await user.selectOptions(screen.getByLabelText('Desde *'), desde)
  if (hasta) await user.selectOptions(screen.getByLabelText('Hasta *'), hasta)
}

const buscar = (user) => user.click(screen.getByRole('button', { name: 'Buscar' }))

// "Hoy" es el lunes 2/11/2026 a las 9:00
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 2, 9, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('buscar espacios libres (HU-03)', () => {
  it('muestra cada resultado con nombre, tipo, sede, capacidad y equipamiento', async () => {
    backend()
    const user = await abrir()

    await completar(user)
    await buscar(user)

    expect(await screen.findByText('2 espacios libres')).toBeInTheDocument()
    expect(screen.getByText('· mar 3/11, 10:00 a 12:00')).toBeInTheDocument()
    const lab = screen.getByRole('heading', { name: 'Laboratorio de Computación 1' }).closest('li')
    expect(within(lab).getByText('Laboratorio · Paseo Colón · 30 personas')).toBeInTheDocument()
    expect(within(lab).getByText('PCs')).toBeInTheDocument()
    expect(within(lab).getByText('Proyector')).toBeInTheDocument()
  })

  it('"Reservar" lleva a la reserva con la fecha y el horario cargados', async () => {
    backend()
    const user = await abrir()

    await completar(user)
    await buscar(user)

    const aula = (await screen.findByRole('heading', { name: 'Aula 101' })).closest('li')
    expect(within(aula).getByRole('link', { name: 'Reservar' })).toHaveAttribute(
      'href',
      '/reservar/1?fecha=2026-11-03&hora_inicio=10%3A00&hora_fin=12%3A00',
    )
  })

  it('manda la fecha y el horario al backend', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await completar(user)
    await buscar(user)
    await screen.findByText('2 espacios libres')

    const params = parametrosDe(fetchFalso, '/espacios/disponibles')
    expect(Object.fromEntries(params)).toEqual({ fecha: '2026-11-03', hora_inicio: '10:00', hora_fin: '12:00' })
  })

  it('con un solo resultado lo dice en singular', async () => {
    backend({ espacios: [AULA_101] })
    const user = await abrir()

    await completar(user)
    await buscar(user)

    expect(await screen.findByText('1 espacio libre')).toBeInTheDocument()
  })

  it('sin resultados lo explica', async () => {
    backend({ espacios: [] })
    const user = await abrir()

    await completar(user)
    await buscar(user)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'No hay espacios libres para ese horario. Probá con otro horario o con menos filtros.',
    )
  })

  it('muestra el error que manda el backend', async () => {
    backend({ busqueda: { status: 422, json: { detail: 'Se puede reservar entre las 8:00 y las 23:00.' } } })
    const user = await abrir()

    await completar(user)
    await buscar(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('Se puede reservar entre las 8:00 y las 23:00.')
  })

  it('la búsqueda queda en la URL: al volver a la pantalla se ven los mismos resultados', async () => {
    const fetchFalso = backend()

    await abrir('/buscar?fecha=2026-11-03&hora_inicio=10:00&hora_fin=12:00&sede_id=3')

    expect(await screen.findByText('2 espacios libres')).toBeInTheDocument()
    expect(screen.getByLabelText('Fecha *')).toHaveValue('2026-11-03')
    expect(parametrosDe(fetchFalso, '/espacios/disponibles').get('sede_id')).toBe('3')
  })
})

describe('validación antes de buscar (HU-03)', () => {
  it('si faltan datos marca cada campo y no busca', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await buscar(user)

    expect(screen.getByText('Elegí una fecha.')).toBeInTheDocument()
    expect(screen.getByText('Elegí la hora de inicio.')).toBeInTheDocument()
    expect(screen.getByText('Elegí la hora de fin.')).toBeInTheDocument()
    expect(screen.getByLabelText('Fecha *')).toHaveAttribute('aria-invalid', 'true')
    expect(parametrosDe(fetchFalso, '/espacios/disponibles')).toBeUndefined()
  })

  it('la hora de fin tiene que ser después de la de inicio', async () => {
    backend()
    const user = await abrir()

    await completar(user, { desde: '12:00', hasta: '10:00' })
    await buscar(user)

    expect(screen.getByText('Tiene que ser después de la hora de inicio.')).toBeInTheDocument()
  })

  it('no deja buscar en una fecha que ya pasó', async () => {
    backend()
    const user = await abrir()

    await completar(user, { fecha: '2026-11-01' })
    await buscar(user)

    expect(screen.getByText('La fecha ya pasó.')).toBeInTheDocument()
  })

  it('hoy no deja buscar un horario que ya pasó', async () => {
    backend()
    const user = await abrir()

    await completar(user, { fecha: '2026-11-02', desde: '08:30', hasta: '10:00' })
    await buscar(user)

    expect(screen.getByText('Ese horario ya pasó.')).toBeInTheDocument()
  })

  it('el calendario no ofrece días pasados', async () => {
    backend()
    await abrir()

    expect(screen.getByLabelText('Fecha *')).toHaveAttribute('min', '2026-11-02')
  })

  it('los horarios se eligen de una lista de 8:00 a 23:00 cada 30 minutos', async () => {
    backend()
    await abrir()

    const desde = within(screen.getByLabelText('Desde *')).getAllByRole('option').map((o) => o.textContent)
    expect(desde.slice(0, 3)).toEqual(['Elegí', '8:00', '8:30'])
    expect(desde.at(-1)).toBe('22:30')
  })
})

describe('filtros (HU-04)', () => {
  it('manda capacidad, sede, tipo y todos los equipos marcados', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await completar(user)
    await user.type(screen.getByLabelText('Capacidad mínima'), '30')
    await user.selectOptions(await screen.findByLabelText('Sede'), 'Paseo Colón')
    await user.selectOptions(screen.getByLabelText('Tipo de espacio'), 'Laboratorio')
    await user.click(screen.getByLabelText('PCs'))
    await user.click(screen.getByLabelText('Proyector'))
    await buscar(user)
    await screen.findByText('2 espacios libres')

    const params = parametrosDe(fetchFalso, '/espacios/disponibles')
    expect(params.get('capacidad_min')).toBe('30')
    expect(params.get('sede_id')).toBe('3')
    expect(params.get('tipo')).toBe('laboratorio')
    expect(params.getAll('equipamiento')).toEqual(['1', '2'])
  })

  it('desmarcar un equipo lo saca de la búsqueda', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await completar(user)
    await user.click(await screen.findByLabelText('PCs'))
    await user.click(screen.getByLabelText('Proyector'))
    await user.click(screen.getByLabelText('PCs'))
    await buscar(user)
    await screen.findByText('2 espacios libres')

    expect(parametrosDe(fetchFalso, '/espacios/disponibles').getAll('equipamiento')).toEqual(['2'])
  })

  it('"Más filtros" muestra cuántos hay activos y se abre y cierra', async () => {
    backend()
    const user = await abrir()
    const boton = screen.getByRole('button', { name: /Más filtros/ })

    expect(boton).toHaveAttribute('aria-expanded', 'false')
    await user.click(boton)
    expect(boton).toHaveAttribute('aria-expanded', 'true')

    await user.type(screen.getByLabelText('Capacidad mínima'), '30')
    await user.click(await screen.findByLabelText('PCs'))
    expect(boton).toHaveTextContent('Más filtros (2)')
  })

  it('el tipo de espacio solo ofrece lo que el rol puede reservar (HU-02)', async () => {
    backend({ sesion: ALUMNO })
    await abrir('/buscar', ALUMNO)

    const opciones = within(screen.getByLabelText('Tipo de espacio')).getAllByRole('option')
    expect(opciones.map((o) => o.textContent)).toEqual(['Todos', 'Espacio de lectura', 'Sala de estudio'])
  })

  it('si no cargan las opciones de los filtros, igual se puede buscar', async () => {
    mockApi({ ...conSesion(), 'GET /espacios/disponibles': { json: [AULA_101] } })
    const user = await abrir()

    await completar(user)
    await buscar(user)

    expect(await screen.findByText('1 espacio libre')).toBeInTheDocument()
    expect(screen.queryByText('Equipamiento')).not.toBeInTheDocument()
  })
})
