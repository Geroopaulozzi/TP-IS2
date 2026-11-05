import re
from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.db.database import Base, get_db
from app.db.seed import cargar_datos
from app.main import app
from app.models import Usuario
from app.services import disponibilidad, mail


@pytest.fixture
def db():
    # Base en memoria: cada test arranca con una base vacía y no toca reserva.db
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(bind=engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


@pytest.fixture(autouse=True)
def mails(monkeypatch):
    """Atrapa los mails que manda la app en vez de enviarlos. Cada uno es (destino, asunto, cuerpo)."""
    enviados = []
    monkeypatch.setattr(mail, "enviar", lambda *datos: enviados.append(datos))
    return enviados


def token_del_mail(cuerpo: str) -> str:
    """Saca el token del link que viene en el mail."""
    return re.search(r"token=(\S+)", cuerpo).group(1)


@pytest.fixture
def client(db):
    """Cliente de la API conectado a la base en memoria, con los datos de prueba cargados."""
    cargar_datos(db)
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app)
    app.dependency_overrides.clear()


def login(client: TestClient, username: str, password: str | None = None) -> dict:
    """Inicia sesión con un usuario del seed (la contraseña es `<Username>.2026`)."""
    response = client.post(
        "/auth/login",
        json={"username": username, "password": password or f"{username.capitalize()}.2026"},
    )
    assert response.status_code == 200, response.text
    return response.json()


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# --- Hora fija: los tests que dependen del día corren "el lunes 2/11/2026 a las 9:00" ---

AHORA = datetime(2026, 11, 2, 9, 0)


@pytest.fixture
def hora_fija(monkeypatch):
    """Uso: `pytestmark = pytest.mark.usefixtures("hora_fija")` al principio del archivo."""
    monkeypatch.setattr(disponibilidad, "ahora", lambda: AHORA)


# --- Una sesión iniciada por rol (el token) ---


@pytest.fixture
def docente(client):
    return login(client, "docente")["token"]


@pytest.fixture
def alumno(client):
    return login(client, "alumno")["token"]


@pytest.fixture
def centro(client):
    return login(client, "centro")["token"]


@pytest.fixture
def admin(client):
    return login(client, "admin")["token"]


@pytest.fixture
def token(docente):
    """Para los tests a los que les da igual el rol: un docente."""
    return docente


def id_de(db, modelo, valor):
    """Id de un registro del seed, por nombre (o por username, si es un usuario)."""
    campo = modelo.username if modelo is Usuario else modelo.nombre
    return db.scalars(select(modelo.id).where(campo == valor)).one()
