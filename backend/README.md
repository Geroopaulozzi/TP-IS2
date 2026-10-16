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
- Un usuario por rol para la demo:

  | Usuario | Contraseña | Rol |
  |---|---|---|
  | `docente` | `Docente.2026` | Docente |
  | `alumno` | `Alumno.2026` | Alumno |
  | `centro` | `Centro.2026` | Centro de estudiantes |
  | `admin` | `Admin.2026` | Administrador |

Todavía no hay reservas de prueba.

**Corrélo de nuevo cada vez que traigas cambios en los modelos.** No hay migraciones: si una tabla cambia, la base vieja queda desactualizada y la app puede fallar.

Los datos están en listas al principio de [`app/db/seed.py`](app/db/seed.py). Para agregar un espacio, se suma una línea a `ESPACIOS`.

## Iniciar sesión en la API

1. `POST /auth/login` con `{"username": "docente", "password": "Docente.2026"}`. Devuelve un `token`, los datos del usuario y sus permisos.
2. En las siguientes llamadas, mandar el header `Authorization: Bearer <token>`. En Swagger (http://localhost:8010/docs) se hace con el botón **Authorize**.
3. `GET /auth/me` devuelve el usuario logueado y sus permisos. `POST /auth/logout` cierra la sesión.

Sin token (o con uno vencido o cerrado) la API responde **401**. Si el rol no alcanza, responde **403**.

Para proteger un endpoint nuevo, usar las dependencias de [`app/api/deps.py`](app/api/deps.py):

```python
from app.api.deps import get_usuario_actual, requiere_rol

@router.get("/algo")
def algo(usuario: Usuario = Depends(get_usuario_actual)): ...       # cualquier usuario logueado

@router.get("/solo-admin")
def solo_admin(usuario: Usuario = Depends(requiere_rol(Rol.ADMIN))): ...  # solo esos roles
```

Qué tipo de espacio puede reservar cada rol está en [`app/services/permisos.py`](app/services/permisos.py).

Las contraseñas nuevas tienen que tener al menos 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial. Las reglas están en `REGLAS_PASSWORD`, en [`app/core/seguridad.py`](app/core/seguridad.py), y `errores_password()` devuelve las que faltan.

## Tests

```bash
pytest
```

Los tests usan una base en memoria que se crea vacía en cada test, así que no tocan tu `reserva.db`. Los fixtures están en [`tests/conftest.py`](tests/conftest.py):

- `db`: sesión de la base en memoria, vacía.
- `client`: cliente de la API conectado a esa base, con los datos de prueba ya cargados. Con `login(client, "docente")` se inicia sesión con un usuario del seed y con `auth(token)` se arma el header.

## Estructura

```
app/
├── api/
│   ├── deps.py       # Usuario logueado y control por rol
│   └── routes/       # Endpoints HTTP (un archivo por recurso)
├── core/
│   ├── config.py     # Configuración general
│   └── seguridad.py  # Hash de contraseñas y tokens
├── db/
│   ├── database.py   # Conexión y sesión de la base local
│   └── seed.py       # Datos de prueba
├── models/       # Modelos SQLAlchemy, un archivo por tabla
│   └── enums.py      # Tipos de espacio, roles y estados de reserva
├── schemas/      # Schemas Pydantic (entrada/salida de la API)
├── services/     # Lógica de negocio (permisos.py: qué puede hacer cada rol)
└── main.py       # Punto de entrada de la app
tests/            # Tests con pytest
```

Para agregar un modelo nuevo: crear su archivo en `app/models/` e importarlo en [`app/models/__init__.py`](app/models/__init__.py). Si no se importa ahí, la tabla no se crea.

## Decisiones de diseño

Por qué SQLite, SQLAlchemy, sin migraciones, cómo está armado el modelo y la regla de solapamiento: ver [docs/resumen-diseno.md](../docs/resumen-diseno.md).
