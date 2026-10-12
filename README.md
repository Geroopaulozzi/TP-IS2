# Proyecto Reserva

Sistema para gestionar y optimizar la asignación de espacios físicos (aulas, laboratorios y espacios generales) evitando solapamientos y garantizando que los recursos cumplan los requerimientos de capacidad y equipamiento.

**Ingeniería de Software 2** · entrega final: 30 de noviembre.

Equipo: Jonathan, Flor, Lucia, Jose y Geronimo.

## Cómo levantarlo

Todo corre en una sola computadora: no hay deploy ni servicios en la nube.

**Requisitos:** Python 3.10 o superior y Node.js 20.19 o superior.

Se necesitan dos terminales, una para el backend y otra para el frontend.

**Terminal 1 · backend:**

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python -m app.db.seed          # crea la base local con datos de prueba
uvicorn app.main:app --reload --port 8010  # levanta la API en http://localhost:8010
```

**Terminal 2 · frontend:**

```bash
cd frontend
npm install
npm run dev                    # levanta la app en http://localhost:5173
```

Abrí http://localhost:5173 en el navegador. En http://localhost:8010/docs se pueden probar los endpoints de la API directamente.

Los comandos `venv`, `pip install`, `cp` y `npm install` se corren una sola vez. Las próximas veces alcanza con `source venv/bin/activate` + `uvicorn app.main:app --reload --port 8010` en el backend y `npm run dev` en el frontend.

Más detalle en [backend/README.md](backend/README.md) y [frontend/README.md](frontend/README.md).

## Estado

| Parte | Estado |
|---|---|
| Repo base, flujo de git, backlog | Listo |
| Modelo de datos y datos de prueba | Listo |
| Proyecto del frontend (React + Vite) | Listo |
| Wireframes | Pendiente (S1-06) |
| Login, roles y búsqueda | Sprint 2 |
| Reservas y solapamientos | Sprint 3 |

El detalle por tarea y responsable está en [docs/planificacion.html](docs/planificacion.html).

## Decisiones de diseño

Resumen de lo que fuimos decidiendo y por qué. El detalle está en los documentos enlazados.

- **Demo local, sin nube.** El objetivo es mostrar el sistema funcionando al profesor desde una computadora. Por eso usamos una base SQLite (un archivo, sin instalar un servidor) y no hay deploy.
- **Backend y frontend separados.** El backend es una API REST en Python + FastAPI. El frontend es una app web que la consume. Así se puede trabajar en paralelo y la API se prueba sola desde `/docs`.
- **Frontend en React + Vite, con JavaScript y CSS común.** Es lo más usado y documentado, sin TypeScript ni librerías de estilos para no sumar cosas que aprender. El frontend llama a `/api/...` y Vite lo reenvía al backend, así que no hace falta configurar CORS. Ver [frontend/README.md](frontend/README.md).
- **Buenas prácticas sin sobredimensionar.** Rama por tarea, pull request revisado por otro integrante y tests para la lógica importante (búsqueda, solapamientos, permisos). Ver [CONTRIBUTING.md](CONTRIBUTING.md).
- **Modelo de datos** ([docs/modelo-datos.md](docs/modelo-datos.md)):
  - Cinco entidades: sede, espacio, equipamiento, usuario y reserva.
  - El tipo de espacio y el rol son valores fijos (columnas), no tablas.
  - El equipamiento es una tabla aparte, porque un espacio puede tener varios equipos y la búsqueda filtra por ellos.
  - Cancelar una reserva no la borra, la marca como cancelada.
  - Dos reservas del mismo espacio se solapan si sus horarios se pisan aunque sea un minuto. Las contiguas (una termina a las 10:00 y la otra empieza a las 10:00) no se solapan.
- **Reglas de negocio** ([docs/backlog.md](docs/backlog.md)): horario de 8 a 23 en bloques de 30 minutos y qué puede reservar cada rol. Algunas están marcadas como *propuesta* hasta confirmarlas en la planning del Sprint 2.

## Estructura del repo

```
backend/    # API en Python + FastAPI, base de datos local (SQLite)
frontend/   # Interfaz web en React + Vite
docs/       # Documentación del proyecto
  ├── planificacion.html   # Planificación de los 4 sprints y reparto de tareas (abrir en el navegador)
  ├── backlog.md           # Historias de usuario y criterios de aceptación
  └── modelo-datos.md      # Diagrama entidad-relación de la base
```

Antes de empezar a programar, leé [CONTRIBUTING.md](CONTRIBUTING.md): ramas, commits y pull requests.
