"""Dos pedidos al mismo tiempo para el mismo horario no pueden crear dos reservas (HU-07).

Usa una base en archivo y una sesión por pedido, como la app real: con la base en memoria
de los otros tests todos los pedidos comparten la misma sesión y no se ve el problema.
"""

from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.db.database import Base, get_db
from app.db.seed import cargar_datos
from app.main import app
from app.models import Espacio, Reserva

PEDIDOS = 10
MANANA = (date.today() + timedelta(days=1)).isoformat()


@pytest.fixture
def base_en_archivo(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'concurrencia.db'}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    Sesion = sessionmaker(bind=engine)
    with Sesion() as db:
        cargar_datos(db)

    def una_sesion_por_pedido():
        with Sesion() as db:
            yield db

    app.dependency_overrides[get_db] = una_sesion_por_pedido
    yield Sesion
    app.dependency_overrides.clear()
    engine.dispose()


def pedir_a_la_vez(client, token, cuerpos):
    largada = Barrier(len(cuerpos))

    def pedir(cuerpo):
        largada.wait()  # todos salen juntos
        return client.post(
            cuerpo.pop("_ruta", "/reservas"), json=cuerpo, headers={"Authorization": f"Bearer {token}"}
        ).status_code

    with ThreadPoolExecutor(len(cuerpos)) as pool:
        return list(pool.map(pedir, cuerpos))


@pytest.mark.parametrize("ruta", ["/reservas", "/reservas/periodicas"])
def test_pedidos_simultaneos_al_mismo_horario_crean_una_sola_reserva(base_en_archivo, ruta):
    client = TestClient(app)
    token = client.post("/auth/login", json={"username": "docente", "password": "Docente.2026"}).json()["token"]
    with base_en_archivo() as db:
        aula = db.scalars(select(Espacio.id).where(Espacio.nombre == "Aula 101")).one()
    cuerpo = {
        "_ruta": ruta,
        "espacio_id": aula,
        "fecha": MANANA,
        "hasta": MANANA,
        "hora_inicio": "10:00",
        "hora_fin": "12:00",
        "motivo": "Parcial",
        "catedra": "Ingeniería de Software 2",
    }

    codigos = pedir_a_la_vez(client, token, [dict(cuerpo) for _ in range(PEDIDOS)])

    with base_en_archivo() as db:
        assert db.query(Reserva).count() == 1
    assert sorted(codigos) == [201] + [409] * (PEDIDOS - 1)
