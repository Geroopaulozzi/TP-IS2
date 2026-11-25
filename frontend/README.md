# Frontend - Proyecto Reserva

App web con **React + Vite**, en **JavaScript** y con **CSS común**.

## La primera vez: instalar

Se hace una sola vez. Requiere **Node.js 20.19 o superior** (`node --version` para ver cuál tenés).

```bash
cd frontend
npm install
```

## Todas las veces: levantar

Primero levantá el backend en otra terminal (ver [backend/README.md](../backend/README.md)). Después:

```bash
npm run dev
```

- App: http://localhost:5173
- Los cambios en el código se ven al instante, sin recargar.
- Sin sesión, la app manda al login. Los usuarios de prueba están en el [README principal](../README.md#usuarios-de-prueba).
- Si al ingresar dice "No se pudo conectar con el servidor", revisá que el backend esté levantado.

El frontend espera el backend en `http://localhost:8010`. **Si ese puerto está ocupado** por otro programa, levantá el backend en otro puerto y decile al frontend dónde está:

```bash
# terminal del backend
uvicorn app.main:app --reload --port 8011
# terminal del frontend
BACKEND_URL=http://localhost:8011 npm run dev
```

## Tests

```bash
npm test
```

Mide la cobertura de `src/` en cada corrida y **falla si baja del 80%** (configurado en `test.coverage` de [`vite.config.js`](vite.config.js)). El reporte completo queda en `coverage/index.html`.

Los tests usan **Vitest** y no necesitan el backend levantado: el backend se simula. Las pantallas se prueban con **Testing Library** sobre un navegador simulado (jsdom). Prueban:

- [`tests/api.test.js`](tests/api.test.js): el cliente de la API. Que llame a `/api/...`, que mande el body como JSON y que convierta los errores del backend (y el caso de backend apagado) en un `ApiError`.
- [`tests/proxy.test.js`](tests/proxy.test.js): que el proxy apunte al backend en el puerto 8010 y saque el `/api` de la ruta.
- [`tests/pantallas.test.jsx`](tests/pantallas.test.jsx): rutas protegidas (sin sesión, al login), sesión guardada y barra superior.
- [`tests/login.test.jsx`](tests/login.test.jsx): iniciar y cerrar sesión, mensajes de error, mail sin verificar, y que al salir (o si vence la sesión) quien entre después arranque de cero, sin la pantalla ni la búsqueda del anterior.
- [`tests/registro.test.jsx`](tests/registro.test.jsx) y [`tests/mails.test.jsx`](tests/mails.test.jsx): registro, verificar el mail, recuperar y restablecer la contraseña.
- [`tests/password.test.js`](tests/password.test.js): las reglas de contraseña, con los mismos casos que el backend.
- [`tests/busqueda.test.jsx`](tests/busqueda.test.jsx) y [`tests/horarios.test.js`](tests/horarios.test.js): la pantalla de búsqueda (validación, filtros, resultados) y los horarios de 8 a 23.
- [`tests/ultimaBusqueda.test.jsx`](tests/ultimaBusqueda.test.jsx): que la última búsqueda vuelva con sus filtros al volver de una reserva, y que los filtros inválidos no rompan la búsqueda.
- [`tests/reserva.test.jsx`](tests/reserva.test.jsx): la nueva reserva. Datos precargados desde la búsqueda, cátedra y motivo según el rol, validación, choque de horarios (409) y resumen de la reserva confirmada.
- [`tests/misReservas.test.jsx`](tests/misReservas.test.jsx): el listado de mis reservas, en tabla (PC) y tarjetas (celular), y la columna de usuario solo para el admin.

Para testear una pantalla se usan los helpers de [`tests/helpers.jsx`](tests/helpers.jsx):

```jsx
import { DOCENTE, conSesion, mockApi, mostrar } from './helpers.jsx'

// Simula el backend: cada ruta con su respuesta. Lo que no está responde 404.
const fetchFalso = mockApi({
  ...conSesion(),                                   // /auth/me y /auth/logout de un docente logueado
  'GET /espacios': { json: [{ id: 1, nombre: 'Aula 101' }] },
  'POST /reservas': { status: 409, json: { detail: 'Se solapa con otra reserva' } },
})
mostrar('/buscar', { token: DOCENTE.token })        // la app completa, con sesión iniciada
expect(await screen.findByText('Aula 101')).toBeInTheDocument()
```

Los elementos se buscan como los ve el usuario (`getByRole`, `getByLabelText`, `getByText`) y las acciones se simulan con `userEvent` (escribir, hacer clic). Con `parametrosDe(fetchFalso, '/espacios/disponibles')` se revisa qué parámetros se le mandaron al backend.

Si el test depende del día de hoy, fijá la fecha solo para ese archivo (ver `busqueda.test.jsx`):

```js
vi.useFakeTimers({ toFake: ['Date'] })
vi.setSystemTime(new Date(2026, 10, 2, 9, 0))   // lunes 2/11/2026, 9:00
```

La otra mitad de la conexión, que el backend responda en `/health`, la prueba el backend en [`tests/test_health.py`](../backend/tests/test_health.py).

## Revisión de pantallas en celular y PC (Playwright)

Recorre todas las pantallas en un navegador real, a **360 px** (celular) y a **1280 px** (PC). En cada una revisa que no haya scroll horizontal y que los botones tengan un tamaño cómodo para tocar, y saca una captura. Usa la app de verdad, así que antes hay que tener todo levantado y la base recién cargada:

```bash
# terminal del backend
python -m app.db.seed && uvicorn app.main:app --port 8010
# terminal del frontend
npm run dev
# otra terminal, en frontend/
npx playwright install chromium     # la primera vez: descarga el navegador
npm run e2e
```

Las capturas quedan en `e2e/capturas/celular/` y `e2e/capturas/pc/` (no se suben al repo). Si ya tenés Chrome, Brave o Chromium instalado, podés usarlo en vez de descargar otro: `NAVEGADOR=/ruta/al/navegador npm run e2e` (por ejemplo `/opt/brave.com/brave/brave`).

No corre en `npm test` ni en GitHub Actions porque necesita los dos servidores levantados. Conviene correrlo después de tocar estilos o pantallas.

## Estructura

```
index.html            # Página base, donde se monta React
vite.config.js        # Configuración de Vite y del proxy al backend
src/
├── main.jsx          # Punto de entrada: monta la app con el router
├── App.jsx           # Rutas: qué pantalla se ve en cada dirección
├── styles.css        # Estilos base de toda la app
├── components/       # Piezas reutilizables
│   ├── Layout.jsx              # Barra superior (con el usuario y "Salir") + contenido
│   ├── Inicio.jsx              # La ruta "/": a la pantalla de inicio del rol
│   ├── RutaProtegida.jsx       # Sin sesión, manda al login
│   ├── SoloConPermiso.jsx      # Sin el permiso (ej. el admin en buscar), a su inicio
│   ├── SoloSinSesion.jsx       # Login y registro: con sesión, manda a la pantalla de inicio
│   ├── Campo.jsx               # Un campo de formulario: etiqueta, control y error
│   ├── Aviso.jsx               # Cartel verde o rojo con el resultado de una acción
│   ├── Confirmar.jsx           # Diálogo para confirmar (cancelar una reserva)
│   ├── FormularioReserva.jsx   # Fecha, horario, cátedra y motivo (nueva reserva y modificar)
│   ├── ResumenReserva.jsx      # Reserva confirmada o modificada
│   ├── ResultadosBusqueda.jsx  # Espacios libres con su botón "Reservar"
│   ├── FormularioMail.jsx      # Un campo de mail (reenviar verificación, recuperar contraseña)
│   ├── CamposPasswordNueva.jsx # Contraseña nueva, sus reglas y "repetir"
│   ├── ReglasPassword.jsx      # Reglas de contraseña que se tildan
│   ├── Esqueleto.jsx           # Tarjetas grises animadas mientras se carga
│   ├── EstadoVacio.jsx         # Cuando no hay nada: ícono, explicación y qué hacer
│   ├── TipoIcono.jsx           # Ícono y color del tipo de espacio
│   ├── Avatar.jsx              # Círculo con las iniciales del usuario
│   └── PanelBienvenida.jsx     # Panel del login y el registro (solo en PC)
├── context/
│   ├── SesionContext.jsx   # Quién está logueado y sus permisos (useSesion)
│   └── AvisosContext.jsx   # Notificaciones flotantes (useAvisos)
├── pages/            # Una pantalla por archivo (LoginPage, RegistroPage, BusquedaPage...)
└── services/
    ├── api.js            # Cliente de la API: todas las llamadas al backend pasan por acá
    ├── espacios.js       # Nombres para mostrar de los tipos de espacio
    ├── filtrosBusqueda.js  # Leer, validar y recuperar los filtros de la búsqueda
    ├── horarios.js       # Horarios de 8 a 23, formato de fechas y validación de la franja
    ├── password.js       # Reglas de contraseña, para mostrarlas mientras se escribe
    ├── roles.js          # Nombres para mostrar de los roles
    ├── ultimaBusqueda.js # La última búsqueda, para no perder los filtros
    └── urls.js           # Armar parámetros de URL
e2e/                  # Revisión de pantallas con Playwright (npm run e2e)
tests/                # Tests con Vitest
└── helpers.jsx       # mockApi, mostrar, sesiones y espacios de prueba, usarHoraFija()
```

### Agregar una pantalla

Los bocetos de cada pantalla, con lo que tiene que mostrar en PC y en celular, están en [`docs/wireframes.html`](../docs/wireframes.html) (abrir en el navegador).

1. Crear `src/pages/MiPantallaPage.jsx`.
2. Agregar la ruta en [`src/App.jsx`](src/App.jsx): `<Route path="mi-ruta" element={<MiPantallaPage />} />`. Si necesita sesión (casi todas), va **dentro** de `<RutaProtegida>`.
3. Si va en la barra superior, agregar el link en [`src/components/Layout.jsx`](src/components/Layout.jsx).
4. Agregar sus tests en `tests/` (ver [Tests](#tests)).

### Pantallas

| Ruta | Pantalla | Sesión |
|---|---|---|
| `/login`, `/registro` | Iniciar sesión y crear cuenta | Sin sesión |
| `/verificar-mail`, `/recuperar-password`, `/restablecer-password` | Links de los mails | Con o sin |
| `/buscar` | Búsqueda con filtros. La búsqueda queda en la URL, y la última se recuerda (`services/ultimaBusqueda.js`): sin parámetros, `/buscar` la recupera | Sí |
| `/reservar/:espacioId?fecha=...&hora_inicio=...&hora_fin=...` | Nueva reserva, con la fecha y el horario que vienen de "Reservar" en la búsqueda. El docente puede tildar "Repetir todas las semanas" | Sí |
| `/mis-reservas/:id/modificar` | Cambiar fecha, horario o motivo de una reserva. Usa el mismo formulario que la nueva reserva (`components/FormularioReserva.jsx`) | Sí |
| `/usuarios` | Solo el admin: lista de usuarios, con un buscador y un selector para cambiarles el rol | Sí (admin) |
| `/espacios` | Solo el admin: lista de espacios, con un formulario para crear uno nuevo o modificarlo. No se pueden borrar | Sí (admin) |
| `/mis-reservas` | Reservas futuras: tabla en PC y tarjetas en el celular. Cada una se puede cancelar, después de confirmar en un diálogo | Sí |

### Usuario logueado y permisos

```jsx
import { useSesion } from '../context/SesionContext.jsx'

const { usuario, permisos } = useSesion()
usuario.nombre, usuario.rol                 // 'docente' | 'alumno' | 'centro_estudiantes' | 'admin'
permisos.tipos_reservables                  // ej. ['aula', 'laboratorio']
permisos.hace_reservas                      // false solo para el admin: no ve buscar ni reservar
permisos.reservas_periodicas                // true solo para docentes
permisos.ve_todas_las_reservas              // true solo para el admin
permisos.gestiona_espacios                  // true solo para el admin: pantalla Espacios
```

Para no mostrar opciones que el rol no puede usar (HU-02), se pregunta a `permisos` y no al rol: así las reglas quedan solo en el backend.

### Llamar a la API

Desde una pantalla se usa `apiFetch` de [`src/services/api.js`](src/services/api.js), con la ruta del backend sin `/api`:

```js
import { apiFetch, ApiError } from '../services/api.js'

const aulas = await apiFetch('/espacios?capacidad_min=30')
await apiFetch('/reservas', { method: 'POST', body: { espacio_id: 1, ... } })
```

El token de la sesión se manda solo. Si el backend responde con error, `apiFetch` tira un `ApiError` con `status` (401, 403, 404...) y el mensaje que mandó FastAPI, listo para mostrar (`error.message`). Si el backend no responde, el `status` es 0. Si responde 401 porque la sesión venció, además se cierra la sesión y la app vuelve al login.

### Estilos

[`src/styles.css`](src/styles.css) ya trae clases para usar en todas las pantallas:

| Clase | Para qué |
|---|---|
| `card` | Recuadro blanco con borde |
| `btn` | Botón (sirve en `<button>` y en `<Link>`) |
| `field` | Campo de formulario: envuelve un `<label>` y su `<input>` o `<select>` |
| `btn-block` | Botón a todo el ancho |
| `btn-secundario`, `btn-peligro`, `btn-chico` | Botón con borde, rojo (acciones que no se deshacen) o chico |
| `chip` | Chip para elegir (con `aria-pressed` en un botón, o con un `<input>` adentro) |
| `alert alert-error`, `alert alert-ok` | Mensaje destacado de error (rojo) o de éxito (verde) |
| `auth` | Columna angosta centrada (login, registro) |
| `muted`, `ok`, `error` | Texto gris, verde (éxito) o rojo (error) |

Para mostrar el resultado de una acción, usar las notificaciones flotantes:

```jsx
import { useAvisos } from '../context/AvisosContext.jsx'

const avisar = useAvisos()
avisar({ ok: true, texto: 'Reserva cancelada.' })   // ok: false para un error
```

Íconos: los de [lucide](https://lucide.dev/icons/), con `import { Search } from 'lucide-react'`. Si el ícono acompaña un texto, va con `aria-hidden="true"`.

Los colores, espacios, sombras y medidas están en variables al principio del archivo. Si una pantalla necesita estilos propios, van en un `.css` con el mismo nombre que la pantalla, importado desde ella.

## Decisiones de diseño

Por qué React, JavaScript, CSS común, el proxy y qué se testea: ver [docs/resumen-diseno.md](../docs/resumen-diseno.md).
