# Proyecto Reserva

Sistema para gestionar y optimizar la asignación de espacios físicos (aulas, laboratorios y espacios generales) evitando solapamientos y garantizando que los recursos cumplan los requerimientos de capacidad y equipamiento.

**Ingeniería de Software 2** · entrega final: 30 de noviembre.

Equipo: Jonathan, Flor, Lucia, Jose y Geronimo.

Todo corre en una sola computadora: no hay deploy ni servicios en la nube.

## Planning & process

Built by a team of 5 in 8 weeks (4 two-week sprints). Tests run on GitHub Actions for every pull request and push to main, with a minimum of 80% coverage.

- [Sprint planning and task breakdown](https://geroopaulozzi.github.io/TP-IS2/planificacion.html)
- [Wireframes](https://geroopaulozzi.github.io/TP-IS2/wireframes.html)
- [Product backlog and acceptance criteria](docs/backlog.md)
- [Design decisions](docs/resumen-diseno.md)
- [Data model](docs/modelo-datos.md)
- [Git workflow](CONTRIBUTING.md)

## Requisitos

- Python 3.10 o superior (`python3 --version`)
- Node.js 20.19 o superior (`node --version`)

## 1. La primera vez: instalar

Se hace una sola vez, desde la raíz del repo.

```bash
# Backend
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python -m app.db.seed          # crea la base local con datos de prueba
cd ..

# Frontend
cd frontend
npm install
cd ..
```

**Opcional, para ver los mails** (verificación de cuenta y recuperar contraseña): instalar [Mailpit](https://mailpit.axllent.org/).

```bash
sudo bash < <(curl -sL https://raw.githubusercontent.com/axllent/mailpit/develop/install.sh)
```

Sin Mailpit todo funciona igual: los mails, con su link, aparecen en la terminal del backend.

Listo. Seguí con el paso 2 para levantarlo.

## Atajo: `make`

Desde la raíz del repo, sin activar el venv. `make` solo lista todos los comandos.

| Comando | Qué hace |
|---|---|
| `make instalar` | La primera vez: crea el venv, instala las dependencias y carga la base |
| `make start` | Levanta la aplicación: backend y frontend juntos. `Ctrl+C` corta los dos |
| `make seed` | Recarga la base con los datos de prueba (borra lo que haya). Para recargar y levantar: `make seed start` |
| `make test` | Tests del backend y del frontend, con cobertura |

Los pasos de abajo son lo mismo, a mano.

## 2. Todas las veces: levantar

Se necesitan dos terminales abiertas al mismo tiempo (tres si usás Mailpit).

**Terminal 1 · backend** (API en http://localhost:8010):

```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --reload --port 8010
```

**Terminal 2 · frontend** (app en http://localhost:5173):

```bash
cd frontend
npm run dev
```

Abrí http://localhost:5173 en el navegador y entrá con uno de los usuarios de prueba. Si el login dice "No se pudo conectar con el servidor", el backend no está levantado. En http://localhost:8010/docs se pueden probar los endpoints de la API directamente.

**Terminal 3 · mails, opcional** (casilla en http://localhost:8025):

```bash
mailpit
```

Para cortar cualquiera: `Ctrl+C` en su terminal.

### Usuarios de prueba

Uno por rol, y un segundo docente y un segundo alumno para mostrar a dos personas reservando lo mismo a la vez (cada pestaña del navegador tiene su propia sesión). Se entra con el usuario o con el mail (`<usuario>@reserva.local`).

| Usuario | Contraseña | Rol |
|---|---|---|
| `docente` | `Docente.2026` | Docente |
| `docente2` | `Docente2.2026` | Docente |
| `alumno` | `Alumno.2026` | Alumno |
| `alumno2` | `Alumno2.2026` | Alumno |
| `centro` | `Centro.2026` | Centro de estudiantes |
| `admin` | `Admin.2026` | Administrador |

También se puede crear una cuenta nueva: queda como alumno y hay que verificar el mail antes de entrar.

## 3. Testear

```bash
# Backend
cd backend
source venv/bin/activate
pytest
cd ..

# Frontend
cd frontend
npm test
cd ..
```

Ninguno de los dos necesita tener nada levantado.

Los dos miden también la **cobertura** (qué porcentaje del código ejecutan los tests) y **fallan si baja del 80%**. Es requisito para mergear a `main`. Al final de la salida está el porcentaje y las líneas que faltan cubrir. El detalle archivo por archivo se ve en el navegador:

```bash
xdg-open backend/htmlcov/index.html     # macOS: open · Windows: start
xdg-open frontend/coverage/index.html
```

Además, GitHub corre los tests y la cobertura en cada push a `main` y en cada pull request (pestaña **Actions**, o el check **Tests** del PR).

## Antes de la demo

El paso a paso de la demo, con qué mostrar de cada requisito y qué hacer si algo falla, está en [docs/guion-demo.md](docs/guion-demo.md). Lo mínimo:

```bash
cd backend && source venv/bin/activate
python -m app.db.seed             # recarga la base: las reservas de prueba son a partir de mañana
python -m app.db.rendimiento      # opcional: muestra que la búsqueda tarda menos de 2 segundos (RNF2)
```

## Después de un `git pull`

```bash
cd backend && source venv/bin/activate
pip install -r requirements.txt   # si cambió requirements.txt
python -m app.db.seed             # si cambiaron los modelos (borra y recarga la base)
cd ../frontend
npm install                       # si cambió package.json
```

Más detalle de cada parte en [backend/README.md](backend/README.md) y [frontend/README.md](frontend/README.md).

## Estado

| Parte | Estado |
|---|---|
| Repo base, flujo de git, backlog | Listo |
| Modelo de datos y datos de prueba | Listo |
| Proyecto del frontend (React + Vite) | Listo |
| Wireframes | Listo |
| Login, roles, registro y recuperar contraseña (backend) | Listo |
| Pantallas de login, registro y recuperar contraseña | Listo |
| Búsqueda con filtros (backend y pantalla) | Listo |
| Rendimiento de la búsqueda (menos de 2 s) | Listo |
| Reservas, solapamientos y mis reservas | Listo |
| Cancelar y modificar reservas | Listo |
| Reservas periódicas (docentes) | Listo |
| Pantalla del admin para asignar roles | Listo |
| Pantalla del admin para crear y modificar espacios | Listo |

El detalle por tarea y responsable está en [docs/planificacion.html](docs/planificacion.html).

## Documentación

```
docs/
├── planificacion.html   # Planificación de los 4 sprints y reparto de tareas (abrir en el navegador)
├── backlog.md           # Historias de usuario, criterios de aceptación y reglas de negocio
├── resumen-diseno.md    # Resumen de diseño: decisiones y por qué las tomamos
├── wireframes.html      # Bocetos de las pantallas en PC y celular (abrir en el navegador)
├── modelo-datos.md      # Diagrama entidad-relación de la base
└── guion-demo.md        # Paso a paso de la demo, requisito por requisito
```

Los `.html` se abren en el navegador. Desde la raíz del repo:

```bash
# Linux
xdg-open docs/planificacion.html
xdg-open docs/wireframes.html

# macOS
open docs/planificacion.html
open docs/wireframes.html

# Windows (PowerShell o cmd)
start docs\planificacion.html
start docs\wireframes.html
```

Los `.md` se leen bien directamente en GitHub. En VS Code, `Ctrl+Shift+V` abre la vista previa (para ver el diagrama de `modelo-datos.md` hace falta la extensión *Markdown Preview Mermaid Support*).

Antes de empezar a programar, leé [CONTRIBUTING.md](CONTRIBUTING.md): ramas, commits y pull requests.

## Estructura del repo

```
backend/    # API en Python + FastAPI, base de datos local (SQLite)
frontend/   # Interfaz web en React + Vite
docs/       # Documentación del proyecto
```
