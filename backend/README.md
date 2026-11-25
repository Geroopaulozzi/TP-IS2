# Backend - Proyecto Reserva

API REST con **Python + FastAPI**. Base de datos **local** (SQLite vía SQLAlchemy), sin servicios en la nube.

## La primera vez: instalar

Se hace una sola vez. Requiere Python 3.10 o superior.

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python -m app.db.seed
```

## Todas las veces: levantar

```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --reload --port 8010
```

El `source venv/bin/activate` va cada vez que abrís una terminal nueva, antes de cualquier comando del backend (`uvicorn`, `pytest`, el seed).

El backend corre en el puerto **8010**. El frontend lo espera ahí, así que no te olvides del `--port 8010`.

- API: http://localhost:8010
- Docs interactivas (Swagger): http://localhost:8010/docs
- Chequeo rápido: http://localhost:8010/health tiene que responder `{"status": "ok"}`.
- La base `reserva.db` se crea sola en `backend/` al levantar la app (está en `.gitignore`, cada uno tiene la suya).

## Mails (opcional)

El registro manda un mail para verificar la cuenta, y "olvidé mi contraseña" manda uno con el link para elegir una nueva. En local los mails no salen a internet:

- **Sin instalar nada:** el backend muestra el mail completo, con el link, en su consola. Alcanza para desarrollar.
- **Con [Mailpit](https://mailpit.axllent.org/)** (recomendado para la demo): atrapa los mails y los muestra en una página como si fuera una casilla.

  ```bash
  # instalar (una sola vez)
  sudo bash < <(curl -sL https://raw.githubusercontent.com/axllent/mailpit/develop/install.sh)
  # levantar, en otra terminal
  mailpit
  ```

  Los mails se ven en http://localhost:8025. El backend los manda a `localhost:1025`, que es el puerto por defecto de Mailpit.

Si hace falta cambiar algo (otro servidor de mail o el frontend en otro puerto), están las variables `SMTP_HOST`, `SMTP_PORT` y `FRONTEND_URL` en [`.env.example`](.env.example).

## Datos de prueba

```bash
python -m app.db.seed
```

Borra las tablas de `reserva.db`, las vuelve a crear y las carga con datos de ejemplo:

- 3 sedes: Paseo Colón, Las Heras y Ciudad Universitaria.
- 20 espacios de los cuatro tipos (aulas, laboratorios, salas de estudio y espacios de lectura), con distintas capacidades.
- Equipamiento: proyector y PCs, repartido entre los espacios.
- Un usuario por rol para la demo, y un segundo docente y un segundo alumno:

  | Usuario | Contraseña | Rol |
  |---|---|---|
  | `docente` | `Docente.2026` | Docente |
  | `docente2` | `Docente2.2026` | Docente |
  | `alumno` | `Alumno.2026` | Alumno |
  | `alumno2` | `Alumno2.2026` | Alumno |
  | `centro` | `Centro.2026` | Centro de estudiantes |
  | `admin` | `Admin.2026` | Administrador |

  Su mail es `<usuario>@reserva.local` y ya viene verificado. Se puede iniciar sesión con el usuario o con el mail.

- 6 reservas a partir de **mañana**, para que la búsqueda muestre espacios ocupados. Por ejemplo, mañana de 10:00 a 12:00 el Aula 101 y el Laboratorio de Computación 1 están ocupados, y el Aula 201 aparece libre porque su reserva termina justo a las 10:00.

Como las reservas dependen del día en que se corre, **antes de la demo hay que correr el seed de nuevo**.

**Corrélo de nuevo cada vez que traigas cambios en los modelos.** No hay migraciones: si una tabla cambia, la base vieja queda desactualizada y la app puede fallar.

Los datos están en listas al principio de [`app/db/seed.py`](app/db/seed.py). Para agregar un espacio, se suma una línea a `ESPACIOS`.

## Iniciar sesión en la API

1. `POST /auth/login` con `{"username": "docente", "password": "Docente.2026"}`. Devuelve un `token`, los datos del usuario y sus permisos.
2. En las siguientes llamadas, mandar el header `Authorization: Bearer <token>`. En Swagger (http://localhost:8010/docs) se hace con el botón **Authorize**.
3. `GET /auth/me` devuelve el usuario logueado y sus permisos. `POST /auth/logout` cierra la sesión.

En `username` va el usuario o el mail.

### Registro

1. `POST /auth/registro` con `nombre`, `username`, `email` y `password`. Crea un **alumno** sin verificar y le manda un mail con el link de verificación.
2. `POST /auth/verificar-mail` con el `token` del link. Recién ahí puede iniciar sesión. Antes, el login responde 403.
3. `POST /auth/reenviar-verificacion` con el `email` manda un link nuevo.

### Recuperar la contraseña

1. `POST /auth/recuperar-password` con el `email`. Si hay una cuenta, le manda un mail con un link que vence en 1 hora. La respuesta es la misma haya o no cuenta.
2. `POST /auth/restablecer-password` con el `token` del link y la `password` nueva, que tiene que cumplir las reglas. Cierra todas las sesiones abiertas de ese usuario.

### Usuarios

El admin ve los usuarios con `GET /usuarios` y les cambia el rol con `PATCH /usuarios/{id}/rol` (por ejemplo, `{"rol": "docente"}`). En el frontend es la pantalla **Usuarios**, que solo ve quien tiene el permiso `gestiona_usuarios`.

### Espacios

El admin da de alta y modifica aulas, laboratorios y salas. No se pueden borrar, para no perder el historial de reservas de un espacio.

| Endpoint | Qué hace |
|---|---|
| `GET /espacios` | Todos los espacios, ordenados por sede y nombre, con su equipamiento |
| `POST /espacios` | Crea un espacio: `{"nombre", "tipo", "capacidad", "sede_id", "equipamiento_ids": [ids]}` |
| `PUT /espacios/{id}` | Modifica un espacio con los mismos datos. Sus reservas no cambian |

Responde **409** si ya hay un espacio con ese nombre en la sede, y **422** si la sede o el equipamiento no existen o la capacidad no es mayor a 0. En el frontend es la pantalla **Espacios**, con el permiso `gestiona_espacios`.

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

## Buscar espacios libres

`GET /espacios/disponibles` (con sesión iniciada) devuelve los espacios sin reservas que se pisen con la franja pedida, de menor a mayor capacidad.

| Parámetro | Obligatorio | Ejemplo |
|---|---|---|
| `fecha` | Sí | `2026-11-03` |
| `hora_inicio`, `hora_fin` | Sí | `10:00`, `12:00` (de 8:00 a 23:00, cada 30 minutos) |
| `capacidad_min` | No | `30` |
| `sede_id` | No | `1` |
| `equipamiento` | No | `equipamiento=1&equipamiento=2`: tiene que tener **todos** |
| `tipo` | No | `aula`, `laboratorio`, `sala_estudio` o `espacio_lectura` |

Solo aparecen los tipos de espacio que el rol puede reservar: un alumno nunca ve aulas. Si falta un dato, el horario no es válido o ya pasó, o un filtro está mal formado (por ejemplo `capacidad_min=abc`), responde **422** con el motivo en `detail`.

Todos los errores de la API, incluidos los de datos mal formados que valida FastAPI, traen `detail` como **texto** listo para mostrar. Los de FastAPI se traducen en [`app/core/errores.py`](app/core/errores.py): si agregás un campo nuevo, sumá su nombre en `NOMBRES`. Sin resultados devuelve `[]`.

Las opciones de los filtros salen de `GET /sedes` y `GET /equipamiento`.

La lógica está en [`app/services/disponibilidad.py`](app/services/disponibilidad.py), junto con la regla de solapamiento (`se_solapan`) que va a usar también la creación de reservas.

## Reservas

Todos piden sesión iniciada.

| Endpoint | Qué hace |
|---|---|
| `GET /espacios/{id}` | Datos de un espacio, para la pantalla de nueva reserva |
| `POST /reservas` | Crea una reserva confirmada (HU-06, HU-08) |
| `GET /reservas` | Reservas futuras y confirmadas, ordenadas por fecha. Cada usuario ve las suyas y el admin las de todos, con quién reservó (HU-09) |
| `GET /reservas/{id}` | Una reserva: la propia, o cualquiera si es admin. Trae `requiere_catedra` según quién la hizo |
| `PUT /reservas/{id}` | Cambia fecha, horario, motivo y cátedra de una reserva futura (HU-11). Mismo body que crear, sin `espacio_id`. Se revalida el solapamiento **sin contar la propia reserva**; si choca responde 409 y no cambia nada |
| `POST /reservas/periodicas` | Solo docentes: una reserva por semana, el mismo día que `fecha`, hasta `hasta` inclusive (máximo 26 semanas). Mismo body que crear, más `hasta`. **Todo o nada**: si alguna fecha choca responde 409 con las fechas que chocan y no crea ninguna (HU-12) |
| `POST /reservas/series/{serie_id}/cancelar` | Cancela juntas las reservas futuras de una serie. Las que ya pasaron quedan como historial |
| `POST /reservas/{id}/cancelar` | Cancela una reserva futura: la propia, o cualquiera si es admin (HU-10). Responde 403 si es ajena, 404 si no existe y 409 si ya estaba cancelada o ya empezó |

El body de `POST /reservas`:

```json
{
  "espacio_id": 1,
  "fecha": "2026-11-03",
  "hora_inicio": "10:00",
  "hora_fin": "12:00",
  "motivo": "Parcial",
  "catedra": "Ingeniería de Software 2"
}
```

- **Docente:** `catedra` es obligatoria y `motivo` tiene que ser uno de `Clase especial`, `Parcial`, `Recuperatorio` u `Otro`.
- **Alumno, centro de estudiantes y admin:** `motivo` es texto libre y `catedra` se ignora.
- **403** si el rol no puede reservar ese tipo de espacio (por ejemplo, un alumno un aula).
- **422** si falta un dato, el horario no es válido o ya pasó.
- **409** si se pisa con otra reserva confirmada del mismo espacio. El mensaje dice con qué horario choca, por ejemplo: "El espacio Aula 101 ya está reservado de 10:00 a 12:00." Las contiguas (una termina cuando empieza la otra) se aceptan.

La lógica de las reservas está en [`app/api/routes/reservas.py`](app/api/routes/reservas.py), y la de solapamiento en [`app/services/disponibilidad.py`](app/services/disponibilidad.py) (`reserva_solapada`).

## Rendimiento de la búsqueda

```bash
python -m app.db.rendimiento
```

Mide cuánto tarda la API con un volumen realista (RNF2): 200 espacios y 5.000 reservas. Arma una base aparte en un archivo temporal, así **no toca tu `reserva.db`**, y llama a la API como las pantallas, con sesión iniciada. Mide la búsqueda sin filtros y con todos los filtros, y "Mis reservas" del admin (que trae las 5.000), 20 veces cada una. Termina con error si alguna consulta tarda 2 segundos o más.

```
  búsqueda sin filtros   promedio    14.6 ms   peor    19.3 ms
  búsqueda con filtros   promedio     8.9 ms   peor    14.5 ms
  mis reservas (admin)   promedio   249.1 ms   peor   366.7 ms

Cumple RNF2: la consulta más lenta tardó 367 ms (menos de 2 s).
```

Para probar con más datos: `python -m app.db.rendimiento --espacios 1000 --reservas 50000`. Los datos salen de [`app/db/volumen.py`](app/db/volumen.py), con una semilla fija para que todos midamos sobre los mismos datos. La misma medición corre en los tests ([`tests/test_rendimiento.py`](tests/test_rendimiento.py)).

## Tests

```bash
pytest
```

Mide la cobertura en cada corrida y **falla si baja del 80%** (configurado en [`pytest.ini`](pytest.ini); en [`.coveragerc`](.coveragerc) se excluye el arranque de los scripts, `if __name__ == "__main__"`). Al final muestra los archivos que no están cubiertos del todo y qué líneas faltan. El reporte completo queda en `htmlcov/index.html`.

Hay dos clases de tests, y los dos pasan por la API real (HTTP, app y base):

- **Por endpoint** (`test_auth.py`, `test_busqueda.py`, ...): cada criterio de aceptación del backlog, uno por uno.
- **Concurrencia** ([`test_concurrencia.py`](tests/test_concurrencia.py)): 10 pedidos a la vez para el mismo horario crean una sola reserva, también desde procesos separados (como `uvicorn --workers`). Usa una base en archivo y una sesión por pedido, como la app real. Prueba además que mientras un pedido guarda otro no puede escribir, y que si la base sigue ocupada se responde 503.
- **De punta a punta** ([`test_punta_a_punta.py`](tests/test_punta_a_punta.py)): flujos completos como los haría un usuario, pasando por varios endpoints seguidos. Por ejemplo, registrarse, verificar el mail, buscar, que el admin le cambie el rol y volver a buscar. También revisa que **todo endpoint pida sesión** salvo los públicos de la lista `PUBLICOS`: si agregás un endpoint, sumalo a `PROTEGIDOS` o el test falla.

Los tests usan una base en memoria que se crea vacía en cada test, así que no tocan tu `reserva.db`. Los fixtures están en [`tests/conftest.py`](tests/conftest.py):

- `db`: sesión de la base en memoria, vacía.
- `mails`: los mails que mandó la app durante el test (no se envían de verdad). `token_del_mail(cuerpo)` saca el token del link.
- `client`: cliente de la API conectado a esa base, con los datos de prueba ya cargados. Con `login(client, "docente")` se inicia sesión con un usuario del seed y con `auth(token)` se arma el header.

## Estructura

```
app/
├── api/
│   ├── routes/          # Endpoints HTTP, un archivo por recurso (solo reciben, validan y responden)
│   ├── deps.py          # Usuario logueado y control por rol
│   ├── cargas.py        # Buscar un espacio o una reserva por id, o responder 404
│   └── reglas_reserva.py  # Reglas de crear, modificar y cancelar reservas (403, 409, 422)
├── core/
│   ├── config.py     # Configuración general
│   ├── errores.py    # Errores de validación como texto
│   └── seguridad.py  # Hash de contraseñas, reglas de contraseña y tokens
├── db/
│   ├── database.py     # Conexión y sesión de la base local
│   ├── seed.py         # Datos de prueba
│   ├── volumen.py      # Datos en volumen para medir el rendimiento
│   └── rendimiento.py  # Script que mide la búsqueda (RNF2)
├── models/       # Modelos SQLAlchemy, un archivo por tabla
│   └── enums.py      # Tipos de espacio, roles y estados de reserva
├── schemas/      # Schemas Pydantic (entrada/salida de la API)
├── services/     # Lógica de negocio, sin nada de HTTP
│   ├── consultas.py     # Qué relaciones cargar con cada modelo
│   ├── cuentas.py       # Buscar usuarios por mail y mandarles los links
│   ├── disponibilidad.py  # Búsqueda, regla de solapamiento y hora actual
│   ├── mail.py          # Envío de mails (Mailpit o consola)
│   ├── permisos.py      # Qué puede hacer cada rol
│   └── tokens_mail.py   # Links de un solo uso de los mails
└── main.py       # Punto de entrada de la app
tests/            # Tests con pytest
└── conftest.py       # Base en memoria, cliente, login por rol, hora fija e id_de()
```

En los tests, los fixtures `docente`, `alumno`, `centro` y `admin` devuelven el token de esa sesión ya iniciada. Si el test depende del día, `pytestmark = pytest.mark.usefixtures("hora_fija")` lo hace correr "el lunes 2/11/2026 a las 9:00".

Para agregar un modelo nuevo: crear su archivo en `app/models/` e importarlo en [`app/models/__init__.py`](app/models/__init__.py). Si no se importa ahí, la tabla no se crea.

## Decisiones de diseño

Por qué SQLite, SQLAlchemy, sin migraciones, cómo está armado el modelo y la regla de solapamiento: ver [docs/resumen-diseno.md](../docs/resumen-diseno.md).
