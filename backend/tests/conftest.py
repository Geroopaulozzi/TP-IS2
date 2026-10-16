import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.db.database import Base, get_db
from app.db.seed import cargar_datos
from app.main import app
from app.services import mail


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
