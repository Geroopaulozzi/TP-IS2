# Proyecto Reserva

Sistema para gestionar y optimizar la asignación de espacios físicos (aulas, laboratorios y espacios generales) evitando solapamientos y garantizando que los recursos cumplan los requerimientos de capacidad y equipamiento.

**Ingeniería de Software 2** · entrega final: 30 de noviembre.

Equipo: Jonathan, Flor, Lucia, Jose y Geronimo.

Todo corre en una sola computadora: no hay deploy ni servicios en la nube.

## Requisitos

- Python 3.10 o superior (`python3 --version`)
- Node.js 20.19 o superior (`node --version`)

## 1. Instalar (una sola vez)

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

## 2. Testear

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

## 3. Levantar

Se necesitan dos terminales abiertas al mismo tiempo.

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

Abrí http://localhost:5173 en el navegador. La pantalla de inicio dice si el frontend se conectó con el backend. En http://localhost:8010/docs se pueden probar los endpoints de la API directamente.

Para cortar cualquiera de los dos: `Ctrl+C` en su terminal.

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
| Login, roles y búsqueda | Sprint 2 |
| Reservas y solapamientos | Sprint 3 |

El detalle por tarea y responsable está en [docs/planificacion.html](docs/planificacion.html).

## Documentación

```
docs/
├── planificacion.html   # Planificación de los 4 sprints y reparto de tareas (abrir en el navegador)
├── backlog.md           # Historias de usuario, criterios de aceptación y reglas de negocio
├── resumen-diseno.md    # Resumen de diseño: decisiones y por qué las tomamos
├── wireframes.html      # Bocetos de las pantallas en PC y celular (abrir en el navegador)
└── modelo-datos.md      # Diagrama entidad-relación de la base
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
