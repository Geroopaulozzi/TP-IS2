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
- En la pantalla de inicio, "Estado del sistema" dice si el frontend llega al backend. Si dice que no se pudo conectar, revisá que el backend esté levantado.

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
- [`tests/pantallas.test.jsx`](tests/pantallas.test.jsx): las rutas y la pantalla de inicio (servidor conectado y sin conexión).

Para testear una pantalla: renderizarla dentro de un `MemoryRouter`, buscar los elementos como los ve el usuario (`screen.getByRole`, `getByText`) y simular el backend con `vi.stubGlobal('fetch', ...)`. Ver `pantallas.test.jsx` como ejemplo.

La otra mitad de la conexión, que el backend responda en `/health`, la prueba el backend en [`tests/test_health.py`](../backend/tests/test_health.py).

## Estructura

```
index.html            # Página base, donde se monta React
vite.config.js        # Configuración de Vite y del proxy al backend
src/
├── main.jsx          # Punto de entrada: monta la app con el router
├── App.jsx           # Rutas: qué pantalla se ve en cada dirección
├── styles.css        # Estilos base de toda la app
├── components/       # Piezas reutilizables (Layout = barra superior + contenido)
├── pages/            # Una pantalla por archivo (InicioPage, LoginPage, BusquedaPage...)
└── services/
    └── api.js        # Cliente de la API: todas las llamadas al backend pasan por acá
tests/                # Tests con Vitest
```

### Agregar una pantalla

Los bocetos de cada pantalla, con lo que tiene que mostrar en PC y en celular, están en [`docs/wireframes.html`](../docs/wireframes.html) (abrir en el navegador).

1. Crear `src/pages/MiPantallaPage.jsx`.
2. Agregar la ruta en [`src/App.jsx`](src/App.jsx): `<Route path="mi-ruta" element={<MiPantallaPage />} />`.
3. Si va en la barra superior, agregar el link en [`src/components/Layout.jsx`](src/components/Layout.jsx).

Las pantallas de login (S2-05) y búsqueda (S2-06) ya tienen su archivo y su ruta, con un texto de "pendiente". Hay que reemplazar ese contenido.

### Llamar a la API

Desde una pantalla se usa `apiFetch` de [`src/services/api.js`](src/services/api.js), con la ruta del backend sin `/api`:

```js
import { apiFetch, ApiError } from '../services/api.js'

const aulas = await apiFetch('/espacios?capacidad_min=30')
await apiFetch('/reservas', { method: 'POST', body: { espacio_id: 1, ... } })
```

Si el backend responde con error, `apiFetch` tira un `ApiError` con `status` (401, 403, 404...) y el mensaje que mandó FastAPI. Si el backend no responde, el `status` es 0.

### Estilos

[`src/styles.css`](src/styles.css) ya trae clases para usar en todas las pantallas:

| Clase | Para qué |
|---|---|
| `card` | Recuadro blanco con borde |
| `btn` | Botón (sirve en `<button>` y en `<Link>`) |
| `field` | Campo de formulario: envuelve un `<label>` y su `<input>` o `<select>` |
| `muted`, `ok`, `error` | Texto gris, verde (éxito) o rojo (error) |

Los colores y medidas están en variables al principio del archivo. Si una pantalla necesita estilos propios, van en un `.css` con el mismo nombre que la pantalla, importado desde ella.

## Decisiones de diseño

Por qué React, JavaScript, CSS común, el proxy y qué se testea: ver [docs/resumen-diseno.md](../docs/resumen-diseno.md).
