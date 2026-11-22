"""Dos pedidos al mismo tiempo para el mismo horario no pueden crear dos reservas (HU-07).

Usa una base en archivo y una sesión por pedido, como la app real: con la base en memoria
de los otros tests todos los pedidos comparten la misma sesión y no se ve el problema.
El bloqueo lo hace la base (escritura_exclusiva), así que vale también con varios procesos.
"""

import asyncio
import multiprocessing
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker

from app.core.errores import base_ocupada
from app.db.database import Base, escritura_exclusiva, get_db
from app.db.seed import cargar_datos
from app.main import app
from app.models import Espacio, Reserva

PEDIDOS = 10
MANANA = (date.today() + timedelta(days=1)).isoformat()


def motor(ruta, espera=15):
    return create_engine(f"sqlite:///{ruta}", connect_args={"check_same_thread": False, "timeout": espera})


def usar_base(ruta, espera=15):
    """Conecta la app a la base en archivo, con una sesión nueva por pedido."""
    engine = motor(ruta, espera)
    Sesion = sessionmaker(bind=engine)

    def una_sesion_por_pedido():
        with Sesion() as db:
            yield db

    app.dependency_overrides[get_db] = una_sesion_por_pedido
    return engine, Sesion


@pytest.fixture
def ruta_base(tmp_path):
    ruta = tmp_path / "concurrencia.db"
    engine = motor(ruta)
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine)() as db:
        cargar_datos(db)
    engine.dispose()
    return ruta


@pytest.fixture
def base_en_archivo(ruta_base):
    engine, Sesion = usar_base(ruta_base)
    yield Sesion
    app.dependency_overrides.clear()
    engine.dispose()


CUERPO_PARCIAL = {
    "fecha": MANANA,
    "hasta": MANANA,
    "hora_inicio": "10:00",
    "hora_fin": "12:00",
    "motivo": "Parcial",
    "catedra": "Ingeniería de Software 2",
}


def token_docente(client):
    return client.post("/auth/login", json={"username": "docente", "password": "Docente.2026"}).json()["token"]


def id_aula(Sesion):
    with Sesion() as db:
        return db.scalars(select(Espacio.id).where(Espacio.nombre == "Aula 101")).one()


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
    token = token_docente(client)
    cuerpo = {"_ruta": ruta, "espacio_id": id_aula(base_en_archivo), **CUERPO_PARCIAL}

    codigos = pedir_a_la_vez(client, token, [dict(cuerpo) for _ in range(PEDIDOS)])

    with base_en_archivo() as db:
        assert db.query(Reserva).count() == 1
    assert sorted(codigos) == [201] + [409] * (PEDIDOS - 1)


# --- Varios procesos: cada uno con su propia conexión, como uvicorn --workers ---


def reservar_en_otro_proceso(ruta, token, cuerpo, largada, resultados):
    """Corre en un proceso aparte: conecta la app a la misma base y pide la reserva."""
    usar_base(ruta)
    client = TestClient(app)
    largada.wait()
    resultados.put(client.post("/reservas", json=cuerpo, headers={"Authorization": f"Bearer {token}"}).status_code)


def test_procesos_distintos_al_mismo_horario_crean_una_sola_reserva(base_en_archivo, ruta_base):
    procesos_a_la_vez = 4
    token = token_docente(TestClient(app))
    cuerpo = {"espacio_id": id_aula(base_en_archivo), **CUERPO_PARCIAL}
    ctx = multiprocessing.get_context("spawn")  # procesos nuevos, sin nada compartido en memoria
    largada, resultados = ctx.Barrier(procesos_a_la_vez), ctx.Queue()
    procesos = [
        ctx.Process(target=reservar_en_otro_proceso, args=(ruta_base, token, cuerpo, largada, resultados))
        for _ in range(procesos_a_la_vez)
    ]
    for p in procesos:
        p.start()
    codigos = sorted(resultados.get(timeout=60) for _ in procesos)
    for p in procesos:
        p.join()

    assert codigos == [201] + [409] * (procesos_a_la_vez - 1)
    with base_en_archivo() as db:
        assert db.query(Reserva).count() == 1


# --- El bloqueo en sí ---


def test_mientras_uno_guarda_otra_conexion_no_puede_escribir(ruta_base):
    rapido = motor(ruta_base, espera=0.1)
    Sesion = sessionmaker(bind=rapido)
    with Sesion() as uno, Sesion() as otro:
        aula = id_aula(Sesion)
        with escritura_exclusiva(uno, Espacio, aula):
            with pytest.raises(OperationalError, match="database is locked"):
                with escritura_exclusiva(otro, Espacio, aula):
                    pass  # pragma: no cover (no llega: la base está tomada)
        # Al terminar el primero, el segundo ya puede
        with escritura_exclusiva(otro, Espacio, aula):
            pass
    rapido.dispose()


def test_si_algo_falla_adentro_se_deshace_y_se_libera(ruta_base):
    engine = motor(ruta_base)
    Sesion = sessionmaker(bind=engine)
    aula = id_aula(Sesion)
    with Sesion() as db:
        with pytest.raises(ValueError):
            with escritura_exclusiva(db, Espacio, aula):
                db.get(Espacio, aula).capacidad = 999
                raise ValueError
        assert db.get(Espacio, aula).capacidad != 999
        with escritura_exclusiva(db, Espacio, aula):  # no quedó tomada
            pass
    engine.dispose()


def test_si_la_base_sigue_ocupada_responde_503(ruta_base):
    engine, Sesion = usar_base(ruta_base, espera=0.1)
    client = TestClient(app)
    token = token_docente(client)
    cuerpo = {"espacio_id": id_aula(Sesion), **CUERPO_PARCIAL}
    try:
        with Sesion() as otro, escritura_exclusiva(otro, Espacio, cuerpo["espacio_id"]):
            response = client.post("/reservas", json=cuerpo, headers={"Authorization": f"Bearer {token}"})
    finally:
        app.dependency_overrides.clear()
        engine.dispose()

    assert response.status_code == 503
    assert response.json()["detail"] == "Hay muchos pedidos a la vez. Probá de nuevo en unos segundos."


def test_otros_errores_de_la_base_no_se_tapan():
    error = OperationalError("SELECT 1", {}, Exception("no such table: reservas"))
    with pytest.raises(OperationalError):
        asyncio.run(base_ocupada(None, error))
