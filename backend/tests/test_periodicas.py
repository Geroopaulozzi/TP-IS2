"""HU-12 · Reservas periódicas del docente (S4-03)."""

from datetime import date, datetime, time, timedelta

import pytest
from sqlalchemy import select

from app.models import Espacio, EstadoReserva, Reserva, Usuario
from app.services import disponibilidad
from tests.conftest import auth, login

# "Hoy" es el lunes 2/11/2026 a las 9:00; la serie arranca el martes 3/11
AHORA = datetime(2026, 11, 2, 9, 0)
MARTES = date(2026, 11, 3)


@pytest.fixture(autouse=True)
def hora_fija(monkeypatch):
    monkeypatch.setattr(disponibilidad, "ahora", lambda: AHORA)


@pytest.fixture
def docente(client):
    return login(client, "docente")["token"]


def id_de(db, nombre):
    return db.scalars(select(Espacio).where(Espacio.nombre == nombre)).one().id


def serie(client, token, db, espacio="Aula 101", **cambios):
    cuerpo = {
        "espacio_id": id_de(db, espacio),
        "fecha": MARTES.isoformat(),
        "hasta": "2026-11-24",  # 4 martes: 3, 10, 17 y 24
        "hora_inicio": "10:00",
        "hora_fin": "12:00",
        "motivo": "Clase especial",
        "catedra": "Ingeniería de Software 2",
        **cambios,
    }
    return client.post("/reservas/periodicas", json=cuerpo, headers=auth(token))


def ocupar(db, fecha, desde="10:00", hasta="12:00", espacio="Aula 101"):
    db.add(
        Reserva(
            espacio=db.scalars(select(Espacio).where(Espacio.nombre == espacio)).one(),
            usuario=db.scalars(select(Usuario).where(Usuario.username == "admin")).one(),
            fecha=fecha,
            hora_inicio=time.fromisoformat(desde),
            hora_fin=time.fromisoformat(hasta),
            motivo="Otro",
        )
    )
    db.commit()


def test_crea_una_reserva_por_semana_el_mismo_dia(client, db, docente):
    response = serie(client, docente, db)

    assert response.status_code == 201, response.text
    fechas = [r["fecha"] for r in response.json()]
    assert fechas == ["2026-11-03", "2026-11-10", "2026-11-17", "2026-11-24"]
    assert {date.fromisoformat(f).weekday() for f in fechas} == {1}  # todas martes
    # Todas de la misma serie, confirmadas y con el mismo horario
    assert len({r["serie_id"] for r in response.json()}) == 1
    assert {(r["hora_inicio"], r["estado"]) for r in response.json()} == {("10:00:00", "confirmada")}


def test_la_fecha_de_fin_es_inclusive_y_puede_no_caer_el_mismo_dia(client, db, docente):
    # Hasta el domingo 22: entran 3, 10 y 17
    response = serie(client, docente, db, hasta="2026-11-22")

    assert [r["fecha"] for r in response.json()] == ["2026-11-03", "2026-11-10", "2026-11-17"]


def test_con_la_fecha_de_fin_igual_a_la_primera_reserva_una_sola(client, db, docente):
    assert len(serie(client, docente, db, hasta=MARTES.isoformat()).json()) == 1


def test_todo_o_nada_si_una_fecha_choca_no_se_crea_ninguna(client, db, docente):
    ocupar(db, date(2026, 11, 17), "11:00", "13:00")

    response = serie(client, docente, db)

    assert response.status_code == 409
    detalle = response.json()["detail"]
    assert detalle.startswith("No se reservó ninguna fecha")
    assert "17/11 (reservado de 11:00 a 13:00)" in detalle
    # Solo está la que ya existía
    assert db.query(Reserva).count() == 1


def test_informa_todas_las_fechas_que_chocan(client, db, docente):
    ocupar(db, date(2026, 11, 10))
    ocupar(db, date(2026, 11, 24), "08:00", "10:30")

    detalle = serie(client, docente, db).json()["detail"]

    assert "10/11" in detalle and "24/11" in detalle
    assert "17/11" not in detalle


def test_una_reserva_contigua_en_alguna_semana_no_choca(client, db, docente):
    ocupar(db, date(2026, 11, 10), "08:00", "10:00")

    assert serie(client, docente, db).status_code == 201


@pytest.mark.parametrize("username", ["alumno", "centro", "admin"])
def test_solo_los_docentes_hacen_reservas_periodicas(client, db, username):
    token = login(client, username)["token"]

    response = serie(client, token, db, espacio="Sala de estudio A", motivo="Estudio", catedra=None)

    assert response.status_code == 403
    assert db.query(Reserva).count() == 0


def test_el_docente_no_puede_hacer_periodica_de_una_sala(client, db, docente):
    assert serie(client, docente, db, espacio="Sala de estudio A").status_code == 403


@pytest.mark.parametrize(
    "cambios, error",
    [
        ({"hasta": "2026-11-01"}, "La fecha de fin tiene que ser posterior a la primera fecha."),
        ({"hasta": "2027-06-01"}, "Una reserva periódica puede tener hasta 26 semanas."),
        ({"fecha": "2026-10-27"}, "La fecha y el horario ya pasaron."),
        ({"hora_inicio": "10:15"}, "Los horarios van en bloques de 30 minutos (por ejemplo 10:00 o 10:30)."),
        ({"catedra": None}, "Indicá la cátedra."),
        ({"motivo": "Charla"}, "Elegí el motivo de la lista."),
    ],
)
def test_datos_invalidos(client, db, docente, cambios, error):
    response = serie(client, docente, db, **cambios)

    assert response.status_code == 422
    assert response.json()["detail"] == error
    assert db.query(Reserva).count() == 0


def test_falta_la_fecha_de_fin(client, db, docente):
    cuerpo = {"espacio_id": id_de(db, "Aula 101"), "fecha": MARTES.isoformat(), "hora_inicio": "10:00",
              "hora_fin": "12:00", "motivo": "Parcial", "catedra": "IS2"}

    response = client.post("/reservas/periodicas", json=cuerpo, headers=auth(docente))

    assert response.json()["detail"] == "Falta la fecha de fin."


def test_espacio_inexistente(client, docente):
    cuerpo = {"espacio_id": 999, "fecha": MARTES.isoformat(), "hasta": "2026-11-24", "hora_inicio": "10:00",
              "hora_fin": "12:00", "motivo": "Parcial", "catedra": "IS2"}

    assert client.post("/reservas/periodicas", json=cuerpo, headers=auth(docente)).status_code == 404


def test_veintiseis_semanas_justas_se_aceptan(client, db, docente):
    hasta = MARTES + timedelta(weeks=25)

    assert len(serie(client, docente, db, hasta=hasta.isoformat()).json()) == 26


# --- Cancelar la serie ---


def cancelar_serie(client, token, serie_id):
    return client.post(f"/reservas/series/{serie_id}/cancelar", headers=auth(token))


def test_cancelar_la_serie_cancela_todas_las_futuras(client, db, docente):
    serie_id = serie(client, docente, db).json()[0]["serie_id"]

    response = cancelar_serie(client, docente, serie_id)

    assert response.status_code == 200
    assert len(response.json()) == 4
    assert {r.estado for r in db.scalars(select(Reserva))} == {EstadoReserva.CANCELADA}
    assert client.get("/reservas", headers=auth(docente)).json() == []


def test_las_fechas_que_ya_pasaron_quedan_como_historial(client, db, docente, monkeypatch):
    serie_id = serie(client, docente, db).json()[0]["serie_id"]
    # Pasaron dos semanas: el 3 y el 10 ya fueron
    monkeypatch.setattr(disponibilidad, "ahora", lambda: datetime(2026, 11, 12, 9, 0))

    response = cancelar_serie(client, docente, serie_id)

    assert [r["fecha"] for r in response.json()] == ["2026-11-17", "2026-11-24"]
    pasadas = db.scalars(select(Reserva).where(Reserva.fecha < date(2026, 11, 12))).all()
    assert {r.estado for r in pasadas} == {EstadoReserva.CONFIRMADA}


def test_cancelar_una_sola_fecha_de_la_serie_deja_las_demas(client, db, docente):
    reservas = serie(client, docente, db).json()

    client.post(f"/reservas/{reservas[1]['id']}/cancelar", headers=auth(docente))

    assert [r["fecha"] for r in client.get("/reservas", headers=auth(docente)).json()] == [
        "2026-11-03", "2026-11-17", "2026-11-24",
    ]


def test_no_se_cancela_la_serie_de_otro(client, db, docente):
    serie_id = serie(client, docente, db).json()[0]["serie_id"]
    alumno = login(client, "alumno")["token"]

    assert cancelar_serie(client, alumno, serie_id).status_code == 403
    assert cancelar_serie(client, login(client, "admin")["token"], serie_id).status_code == 200


def test_serie_inexistente_o_ya_cancelada(client, db, docente):
    serie_id = serie(client, docente, db).json()[0]["serie_id"]
    cancelar_serie(client, docente, serie_id)

    assert cancelar_serie(client, docente, serie_id).status_code == 404
    assert cancelar_serie(client, docente, "no-existe").status_code == 404


def test_las_reservas_sueltas_no_tienen_serie(client, db, docente):
    cuerpo = {"espacio_id": id_de(db, "Aula 102"), "fecha": MARTES.isoformat(), "hora_inicio": "10:00",
              "hora_fin": "12:00", "motivo": "Parcial", "catedra": "IS2"}

    assert client.post("/reservas", json=cuerpo, headers=auth(docente)).json()["serie_id"] is None
