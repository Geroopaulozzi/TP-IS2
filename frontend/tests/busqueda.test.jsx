import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ALUMNO, AULA_101, DOCENTE, LAB_1, conSesion, mockApi, mostrar, parametrosDe, usarHoraFija } from './helpers.jsx'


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

usarHoraFija()

describe('buscar espacios libres (HU-03)', () => {
  it('muestra cada resultado con nombre, tipo, sede, capacidad y equipamiento', async () => {
    backend()
    const user = await abrir()

    await completar(user)
    await buscar(user)

    expect(await screen.findByText('2 espacios libres')).toBeInTheDocument()
    expect(screen.getByText('· mar 3/11, 10:00 a 12:00')).toBeInTheDocument()
    const lab = screen.getByRole('heading', { name: 'Laboratorio de Computación 1' }).closest('li')
    expect(within(lab).getByText('Laboratorio')).toBeInTheDocument()
    expect(within(lab).getByText('Paseo Colón')).toBeInTheDocument()
    expect(within(lab).getByText('30 personas')).toBeInTheDocument()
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

describe('atajos y ayudas de la búsqueda', () => {
  it('"Mañana" y "Por la tarde" completan la fecha y el horario', async () => {
    const fetchFalso = backend()
    const user = await abrir()

    await user.click(screen.getByRole('button', { name: 'Mañana' }))
    await user.click(screen.getByRole('button', { name: 'Por la tarde' }))

    expect(screen.getByLabelText('Fecha *')).toHaveValue('2026-11-03')
    expect(screen.getByLabelText('Desde *')).toHaveValue('14:00')
    expect(screen.getByLabelText('Hasta *')).toHaveValue('18:00')
    expect(screen.getByRole('button', { name: 'Mañana' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Hoy' })).toHaveAttribute('aria-pressed', 'false')

    await buscar(user)
    await screen.findByText('2 espacios libres')
    expect(parametrosDe(fetchFalso, '/espacios/disponibles').get('hora_inicio')).toBe('14:00')
  })

  it('mientras busca muestra tarjetas de carga', async () => {
    let responder
    mockApi({
      ...conSesion(),
      'GET /sedes': { json: [] },
      'GET /equipamiento': { json: [] },
    })
    vi.stubGlobal('fetch', vi.fn((url) => {
      if (url.includes('/espacios/disponibles')) return new Promise((r) => { responder = r })
      if (url.includes('/auth/me')) return Promise.resolve(Response.json({ usuario: DOCENTE.usuario, permisos: DOCENTE.permisos }))
      return Promise.resolve(Response.json([]))
    }))
    const user = await abrir()

    await completar(user)
    await buscar(user)

    expect(await screen.findByText('Buscando espacios libres…')).toBeInTheDocument()
    responder(Response.json([AULA_101]))
    expect(await screen.findByText('1 espacio libre')).toBeInTheDocument()
  })

  it('sin resultados con filtros puestos ofrece quitarlos, y busca sin ellos', async () => {
    const fetchFalso = backend({ espacios: [] })

    await abrir('/buscar?fecha=2026-11-03&hora_inicio=10:00&hora_fin=12:00&capacidad_min=500')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Quitar filtros' }))

    await vi.waitFor(() => expect(parametrosDe(fetchFalso, '/espacios/disponibles').get('capacidad_min')).toBeNull())
    expect(screen.getByLabelText('Capacidad mínima')).toHaveValue(null)
  })

  it('sin filtros puestos no ofrece quitarlos', async () => {
    backend({ espacios: [] })

    await abrir('/buscar?fecha=2026-11-03&hora_inicio=10:00&hora_fin=12:00')

    expect(await screen.findByText(/No hay espacios libres/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quitar filtros' })).not.toBeInTheDocument()
  })
})
