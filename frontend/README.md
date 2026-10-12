# Frontend - Proyecto Reserva

App web con **React + Vite**, en **JavaScript** y con **CSS común**.

## Setup

Se hace una sola vez. Requiere **Node.js 20.19 o superior** (`node --version` para ver cuál tenés).

```bash
cd frontend
npm install
```

## Correr en desarrollo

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

Los tests usan **Vitest** y no necesitan el backend levantado: el backend se simula. Prueban:

- [`tests/api.test.js`](tests/api.test.js): el cliente de la API. Que llame a `/api/...`, que mande el body como JSON y que convierta los errores del backend (y el caso de backend apagado) en un `ApiError`.
- [`tests/proxy.test.js`](tests/proxy.test.js): que el proxy apunte al backend en el puerto 8010 y saque el `/api` de la ruta.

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

- **React + Vite.** React es lo más usado para armar pantallas con componentes reutilizables y tiene mucha documentación. Vite levanta el proyecto en segundos y recarga al instante.
- **JavaScript, no TypeScript.** Es más simple para un equipo con distintos niveles, y como se evalúa la demo y no el código, el tipado aporta poco.
- **CSS común con variables, sin librerías.** No hay nada nuevo que aprender. Lo responsive (RNF3) se resuelve con estilos pensados primero para celular (*mobile first*) y `@media` para pantallas grandes.
- **React Router** para pasar de una pantalla a otra (login, búsqueda, reservas) sin recargar la página.
- **Proxy de Vite en lugar de CORS.** El frontend llama a `/api/...` y Vite lo reenvía al backend. Para el navegador es todo el mismo sitio, así que el backend no necesita configurar CORS.
- **Un solo cliente de API** (`services/api.js`). Así el manejo de errores y, más adelante, el token de la sesión (S2-05) se resuelven en un solo lugar.
- **Tests solo para el código con lógica** (Vitest), como el cliente de la API y el proxy. Las pantallas que solo muestran contenido no se testean. La lógica importante (búsqueda, solapamientos, permisos) está en el backend y se testea ahí.
