# Backend - Proyecto Reserva

API REST con **Python + FastAPI**. Base de datos **local** (SQLite vía SQLAlchemy), sin servicios en la nube.

## Setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

## Correr en desarrollo

```bash
uvicorn app.main:app --reload
```

- API: http://localhost:8000
- Docs interactivas (Swagger): http://localhost:8000/docs
- La base `reserva.db` se crea sola en `backend/` al levantar la app (está en `.gitignore`).

## Tests

```bash
pytest
```

## Estructura

```
app/
├── api/routes/   # Endpoints HTTP (un archivo por recurso)
├── core/         # Configuración general
├── db/           # Conexión y sesión de la base de datos local
├── models/       # Modelos SQLAlchemy (tablas)
├── schemas/      # Schemas Pydantic (entrada/salida de la API)
├── services/     # Lógica de negocio
└── main.py       # Punto de entrada de la app
tests/            # Tests con pytest
```
