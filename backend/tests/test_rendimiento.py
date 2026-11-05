"""HU-05 · Búsqueda rápida: menos de 2 segundos con un volumen realista (RNF2, S2-07)."""

import sys
import time as reloj
from datetime import date, time, timedelta
from itertools import combinations

import pytest
from sqlalchemy import create_engine, select, text
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.db import rendimiento
from app.db.database import Base
from app.db.seed import cargar_datos
from app.db.volumen import cargar_volumen
from app.models import Espacio, Reserva, TipoEspacio
from app.services.disponibilidad import reserva_que_solapa, se_solapan
from tests.conftest import auth, login

MANANA = date.today() + timedelta(days=1)


@pytest.fixture
def con_volumen(client, db):
    cargar_volumen(db, MANANA, cantidad_espacios=200, cantidad_reservas=5000)
    return client


def test_el_volumen_tiene_la_cantidad_pedida(con_volumen, db):
    assert db.query(Espacio).count() == 200
    assert db.query(Reserva).count() == 5000
    assert {e.tipo for e in db.scalars(select(Espacio))} == set(TipoEspacio)


def test_el_volumen_es_realista_sin_solapamientos_y_en_horario(con_volumen, db):
    reservas = db.scalars(select(Reserva)).all()
    por_espacio_y_dia = {}
    for r in reservas:
        assert time(8) <= r.hora_inicio < r.hora_fin <= time(23)
        assert r.hora_inicio.minute in (0, 30) and r.hora_fin.minute in (0, 30)
        assert MANANA <= r.fecha < MANANA + timedelta(days=30)
        por_espacio_y_dia.setdefault((r.espacio_id, r.fecha), []).append(r)

    for mismas in por_espacio_y_dia.values():
        for a, b in combinations(mismas, 2):
            assert not se_solapan(a.hora_inicio, a.hora_fin, b.hora_inicio, b.hora_fin)


def test_con_la_misma_semilla_salen_los_mismos_datos():
    def generar():
        engine = create_engine("sqlite://", poolclass=StaticPool)
        Base.metadata.create_all(engine)
        with Session(engine) as db:
            cargar_datos(db)
            cargar_volumen(db, MANANA, cantidad_espacios=30, cantidad_reservas=100)
            datos = [
                (r.espacio.nombre, r.fecha, r.hora_inicio, r.hora_fin)
                for r in db.scalars(select(Reserva).order_by(Reserva.id))
            ]
        engine.dispose()
        return datos

    assert generar() == generar()


@pytest.mark.parametrize(
    "filtros",
    [
        {},
        {"capacidad_min": 20, "sede_id": 1, "equipamiento": [1, 2], "tipo": "aula"},
    ],
    ids=["sin filtros", "con todos los filtros"],
)
def test_la_busqueda_tarda_menos_de_2_segundos(con_volumen, filtros):
    token = login(con_volumen, "admin")["token"]
    params = {"fecha": (MANANA + timedelta(days=5)).isoformat(), "hora_inicio": "10:00", "hora_fin": "12:00", **filtros}

    inicio = reloj.perf_counter()
    response = con_volumen.get("/espacios/disponibles", params=params, headers=auth(token))
    duracion = reloj.perf_counter() - inicio

    assert response.status_code == 200
    assert duracion < 2.0, f"La búsqueda tardó {duracion:.2f} s"


def test_mis_reservas_del_admin_con_todo_el_volumen_tarda_menos_de_2_segundos(con_volumen):
    token = login(con_volumen, "admin")["token"]

    inicio = reloj.perf_counter()
    response = con_volumen.get("/reservas", headers=auth(token))
    duracion = reloj.perf_counter() - inicio

    assert len(response.json()) == 5000
    assert duracion < 2.0, f"Tardó {duracion:.2f} s"


def test_la_busqueda_usa_el_indice_de_reservas_por_espacio_y_fecha(db):
    # Si alguien cambia la consulta o el índice y deja de usarse, la búsqueda escala mal (RNF2)
    consulta = select(Espacio.id).where(~reserva_que_solapa(MANANA, time(10), time(12)))
    sql = str(consulta.compile(db.get_bind(), compile_kwargs={"literal_binds": True}))

    plan = " ".join(fila[-1] for fila in db.execute(text(f"EXPLAIN QUERY PLAN {sql}")))

    assert "USING INDEX ix_reservas_espacio_fecha" in plan


def test_el_script_de_medicion_informa_si_cumple(monkeypatch, capsys):
    monkeypatch.setattr(sys, "argv", ["rendimiento", "--espacios", "40", "--reservas", "200"])
    monkeypatch.setattr(rendimiento, "REPETICIONES", 2)

    assert rendimiento.main() == 0
    salida = capsys.readouterr().out
    assert "búsqueda con filtros" in salida
    assert "mis reservas (admin)" in salida
    assert "Cumple RNF2" in salida


def test_el_script_de_medicion_falla_si_no_cumple(monkeypatch, capsys):
    monkeypatch.setattr(sys, "argv", ["rendimiento", "--espacios", "40", "--reservas", "200"])
    monkeypatch.setattr(rendimiento, "REPETICIONES", 1)
    monkeypatch.setattr(rendimiento, "LIMITE_SEGUNDOS", 0)

    assert rendimiento.main() == 1
    assert "NO CUMPLE" in capsys.readouterr().out
