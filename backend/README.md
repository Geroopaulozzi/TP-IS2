# Backend - Proyecto Reserva

API REST con **Python + FastAPI**. Base de datos **local** (SQLite vía SQLAlchemy), sin servicios en la nube.

## Setup

Se hace una sola vez. Requiere Python 3.10 o superior.

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python -m app.db.seed
```

Cada vez que abras una terminal nueva, activá el entorno con `source venv/bin/activate` antes de correr cualquier comando.

## Correr en desarrollo

```bash
uvicorn app.main:app --reload --port 8010
```

El backend corre en el puerto **8010**. El frontend lo espera ahí, así que no te olvides del `--port 8010`.

- API: http://localhost:8010
- Docs interactivas (Swagger): http://localhost:8010/docs
- Chequeo rápido: http://localhost:8010/health tiene que responder `{"status": "ok"}`.
- La base `reserva.db` se crea sola en `backend/` al levantar la app (está en `.gitignore`, cada uno tiene la suya).

## Datos de prueba

```bash
python -m app.db.seed
```

Borra las tablas de `reserva.db`, las vuelve a crear y las carga con datos de ejemplo:

- 3 sedes: Paseo Colón, Las Heras y Ciudad Universitaria.
- 20 espacios de los cuatro tipos (aulas, laboratorios, salas de estudio y espacios de lectura), con distintas capacidades.
- Equipamiento: proyector y PCs, repartido entre los espacios.

Todavía no hay usuarios ni reservas de prueba. Los usuarios (uno por rol) se agregan en S2-02.

**Corrélo de nuevo cada vez que traigas cambios en los modelos.** No hay migraciones: si una tabla cambia, la base vieja queda desactualizada y la app puede fallar.

Los datos están en listas al principio de [`app/db/seed.py`](app/db/seed.py). Para agregar un espacio, se suma una línea a `ESPACIOS`.

## Tests

```bash
pytest
```

Los tests usan una base en memoria que se crea vacía en cada test, así que no tocan tu `reserva.db`. Ver el fixture `db` en [`tests/test_modelos.py`](tests/test_modelos.py).

## Estructura

```
app/
├── api/routes/   # Endpoints HTTP (un archivo por recurso)
├── core/         # Configuración general
├── db/
│   ├── database.py   # Conexión y sesión de la base local
│   └── seed.py       # Datos de prueba
├── models/       # Modelos SQLAlchemy, un archivo por tabla
│   └── enums.py      # Tipos de espacio, roles y estados de reserva
├── schemas/      # Schemas Pydantic (entrada/salida de la API)
├── services/     # Lógica de negocio
└── main.py       # Punto de entrada de la app
tests/            # Tests con pytest
```

Para agregar un modelo nuevo: crear su archivo en `app/models/` e importarlo en [`app/models/__init__.py`](app/models/__init__.py). Si no se importa ahí, la tabla no se crea.

## Decisiones de diseño

Por qué SQLite, SQLAlchemy, sin migraciones, cómo está armado el modelo y la regla de solapamiento: ver [docs/resumen-diseno.md](../docs/resumen-diseno.md).
