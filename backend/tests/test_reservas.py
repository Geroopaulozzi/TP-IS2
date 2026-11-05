"""HU-06 · Solicitar una reserva y HU-07 · Bloquear reservas solapadas."""

from datetime import date, datetime, time

import pytest
from sqlalchemy import select

from app.models import Espacio, EstadoReserva, Reserva, Usuario
from app.services import disponibilidad
from tests.conftest import auth, login

AHORA = datetime(2026, 11, 2, 9, 0)
HOY = AHORA.date()
MANANA = date(2026, 11, 3)


@pytest.fixture(autouse=True)
def hora_fija(monkeypatch):
    monkeypatch.setattr(disponibilidad, "ahora", lambda: AHORA)


@pytest.fixture
def docente(client):
    return login(client, "docente")["token"]


@pytest.fixture
def alumno(client):
    return login(client, "alumno")["token"]


@pytest.fixture
def admin(client):
    return login(client, "admin")["token"]


def id_de(db, nombre):
    return db.scalars(select(Espacio).where(Espacio.nombre == nombre)).one().id


def datos(db, espacio="Aula 101", **cambios):
    cuerpo = {
        "espacio_id": id_de(db, espacio),
        "fecha": MANANA.isoformat(),
        "hora_inicio": "10:00",
        "hora_fin": "12:00",
        "motivo": "Parcial",
        "catedra": "Ingeniería de Software 2",
    }
    cuerpo.update(cambios)
    return cuerpo


def crear(client, token, cuerpo):
    return client.post("/reservas", json=cuerpo, headers=auth(token))


def guardar(
    db,
    username="docente",
    espacio="Aula 101",
    fecha=MANANA,
    desde="10:00",
    hasta="12:00",
    motivo="Parcial",
    catedra="Ingeniería de Software 2",
    estado=EstadoReserva.CONFIRMADA,
):
    reserva = Reserva(
        espacio=db.scalars(select(Espacio).where(Espacio.nombre == espacio)).one(),
        usuario=db.scalars(select(Usuario).where(Usuario.username == username)).one(),
        fecha=fecha,
        hora_inicio=time.fromisoformat(desde),
        hora_fin=time.fromisoformat(hasta),
        motivo=motivo,
        catedra=catedra,
        estado=estado,
    )
    db.add(reserva)
    db.commit()
    return reserva


def test_docente_confirma_la_reserva(client, db, docente):
    response = crear(client, docente, datos(db))

    assert response.status_code == 201, response.text
    reserva = response.json()
    assert reserva["estado"] == "confirmada"
    assert reserva["fecha"] == MANANA.isoformat()
    assert reserva["hora_inicio"] == "10:00:00"
    assert reserva["hora_fin"] == "12:00:00"
    assert reserva["motivo"] == "Parcial"
    assert reserva["catedra"] == "Ingeniería de Software 2"
    assert reserva["espacio"]["nombre"] == "Aula 101"
    assert reserva["espacio"]["sede"]["nombre"] == "Paseo Colón"
    assert reserva["usuario"]["username"] == "docente"

    guardada = db.scalars(select(Reserva)).one()
    assert guardada.usuario.username == "docente"
    assert guardada.estado == EstadoReserva.CONFIRMADA


@pytest.mark.parametrize("falta", ["fecha", "hora_inicio", "hora_fin", "motivo"])
def test_falta_un_dato_obligatorio(client, db, docente, falta):
    cuerpo = datos(db)
    del cuerpo[falta]

    assert crear(client, docente, cuerpo).status_code == 422


def test_el_motivo_no_puede_estar_vacio(client, db, docente):
    assert crear(client, docente, datos(db, motivo="   ")).status_code == 422


def test_el_docente_necesita_catedra(client, db, docente):
    response = crear(client, docente, datos(db, catedra=None))

    assert response.status_code == 422
    assert "cátedra" in response.json()["detail"].lower()


def test_el_docente_elige_el_motivo_de_la_lista(client, db, docente):
    response = crear(client, docente, datos(db, motivo="Estudio grupal"))

    assert response.status_code == 422
    assert "lista" in response.json()["detail"].lower()


def test_alumno_no_puede_reservar_un_aula(client, db, alumno):
    response = crear(client, alumno, datos(db, catedra=None))

    assert response.status_code == 403
    assert db.scalars(select(Reserva)).all() == []


def test_alumno_reserva_una_sala_sin_catedra(client, db, alumno):
    response = crear(
        client,
        alumno,
        datos(db, espacio="Sala de estudio A", motivo="Estudio grupal", catedra=None),
    )

    assert response.status_code == 201, response.text
    reserva = response.json()
    assert reserva["catedra"] is None
    assert reserva["motivo"] == "Estudio grupal"


def test_solapamiento_se_rechaza_con_el_horario(client, db, docente):
    assert crear(client, docente, datos(db)).status_code == 201

    response = crear(client, docente, datos(db, hora_inicio="11:00", hora_fin="13:00"))

    assert response.status_code == 409
    detalle = response.json()["detail"]
    assert "Aula 101" in detalle
    assert "10:00" in detalle
    assert "12:00" in detalle
    assert len(db.scalars(select(Reserva)).all()) == 1


def test_reserva_contigua_se_acepta(client, db, docente):
    assert crear(client, docente, datos(db)).status_code == 201

    response = crear(client, docente, datos(db, hora_inicio="12:00", hora_fin="14:00"))

    assert response.status_code == 201, response.text


def test_mismo_horario_en_otra_aula_se_acepta(client, db, docente):
    assert crear(client, docente, datos(db)).status_code == 201

    response = crear(client, docente, datos(db, espacio="Aula 102"))

    assert response.status_code == 201, response.text


def test_admin_puede_reservar_cualquier_tipo(client, db, admin):
    response = crear(
        client, admin, datos(db, espacio="Sala de estudio A", motivo="Reunión", catedra=None)
    )

    assert response.status_code == 201, response.text
    assert response.json()["catedra"] is None


def test_sin_sesion_no_se_puede_reservar(client, db):
    assert client.post("/reservas", json=datos(db)).status_code == 401


def test_espacio_inexistente(client, db, docente):
    response = crear(client, docente, datos(db, espacio_id=9999))

    assert response.status_code == 404


def test_devuelve_el_espacio_elegido(client, db, docente):
    response = client.get(f"/espacios/{id_de(db, 'Aula 101')}", headers=auth(docente))

    assert response.status_code == 200, response.text
    assert response.json()["nombre"] == "Aula 101"
    assert response.json()["sede"]["nombre"] == "Paseo Colón"


def test_get_de_un_espacio_inexistente(client, docente):
    assert client.get("/espacios/9999", headers=auth(docente)).status_code == 404


def test_horario_invalido(client, db, docente):
    response = crear(client, docente, datos(db, hora_fin="09:00"))

    assert response.status_code == 422


def test_la_reserva_confirmada_ocupa_el_espacio_en_la_busqueda(client, db, docente):
    assert crear(client, docente, datos(db)).status_code == 201

    response = client.get(
        "/espacios/disponibles",
        params={"fecha": MANANA.isoformat(), "hora_inicio": "10:00", "hora_fin": "12:00"},
        headers=auth(docente),
    )

    assert response.status_code == 200, response.text
    assert "Aula 101" not in {espacio["nombre"] for espacio in response.json()}


def test_una_reserva_cancelada_no_bloquea(client, db, docente):
    respuesta = crear(client, docente, datos(db))
    assert respuesta.status_code == 201
    reserva = db.get(Reserva, respuesta.json()["id"])
    reserva.estado = EstadoReserva.CANCELADA
    db.commit()

    response = crear(client, docente, datos(db, hora_inicio="11:00", hora_fin="13:00"))

    assert response.status_code == 201, response.text


# --- HU-09 · Ver mis reservas ---


def test_mis_reservas_devuelve_solo_las_propias_y_ordenadas(client, db, docente):
    guardar(db, fecha=date(2026, 11, 5), espacio="Aula 102")
    guardar(db, fecha=MANANA, espacio="Aula 101")
    guardar(
        db,
        username="alumno",
        espacio="Sala de estudio A",
        motivo="Estudio grupal",
        catedra=None,
    )

    response = client.get("/reservas", headers=auth(docente))

    assert response.status_code == 200, response.text
    reservas = response.json()
    assert [r["espacio"]["nombre"] for r in reservas] == ["Aula 101", "Aula 102"]
    assert {r["usuario"]["username"] for r in reservas} == {"docente"}
    assert reservas[0]["espacio"]["sede"]["nombre"] == "Paseo Colón"


def test_mis_reservas_excluye_pasadas_y_canceladas(client, db, docente):
    guardar(db, fecha=HOY, desde="08:00", hasta="09:00")
    guardar(db, fecha=HOY, desde="10:00", hasta="11:00")
    guardar(db, fecha=MANANA, estado=EstadoReserva.CANCELADA)
    guardar(db, fecha=MANANA)

    response = client.get("/reservas", headers=auth(docente))

    assert response.status_code == 200, response.text
    fechas = [(r["fecha"], r["hora_inicio"]) for r in response.json()]
    assert fechas == [(HOY.isoformat(), "10:00:00"), (MANANA.isoformat(), "10:00:00")]


def test_admin_ve_las_reservas_de_todos(client, db, admin):
    guardar(db, username="docente")
    guardar(
        db,
        username="alumno",
        espacio="Sala de estudio A",
        motivo="Estudio grupal",
        catedra=None,
    )

    response = client.get("/reservas", headers=auth(admin))

    assert response.status_code == 200, response.text
    assert {r["usuario"]["username"] for r in response.json()} == {"docente", "alumno"}


def test_sin_reservas_devuelve_lista_vacia(client, docente):
    response = client.get("/reservas", headers=auth(docente))

    assert response.status_code == 200
    assert response.json() == []


# --- HU-07 · Todos los casos de solapamiento al reservar (S3-06) ---


@pytest.mark.parametrize(
    "nueva, se_acepta",
    [
        (("10:00", "12:00"), False),  # mismo horario
        (("09:00", "11:00"), False),  # se pisa al inicio
        (("11:00", "13:00"), False),  # se pisa al final
        (("09:00", "13:00"), False),  # contiene a la existente
        (("10:30", "11:30"), False),  # queda adentro de la existente
        (("10:00", "10:30"), False),  # empieza igual, termina antes
        (("08:00", "10:00"), True),   # contigua antes
        (("12:00", "14:00"), True),   # contigua después
        (("14:00", "15:00"), True),   # separada
    ],
)
def test_solapamientos_con_una_reserva_existente(client, db, docente, nueva, se_acepta):
    guardar(db, desde="10:00", hasta="12:00")
    desde, hasta = nueva

    response = crear(client, docente, datos(db, hora_inicio=desde, hora_fin=hasta))

    assert response.status_code == (201 if se_acepta else 409), response.text
    assert len(db.scalars(select(Reserva)).all()) == (2 if se_acepta else 1)


def test_el_choque_informa_el_horario_de_la_reserva_que_se_pisa(client, db, docente):
    # Con dos reservas en el día, informa la que choca, no la primera del día
    guardar(db, desde="08:00", hasta="09:00")
    guardar(db, desde="14:00", hasta="16:00")

    response = crear(client, docente, datos(db, hora_inicio="15:00", hora_fin="17:00"))

    assert response.status_code == 409
    assert "de 14:00 a 16:00" in response.json()["detail"]


def test_una_reserva_de_otro_dia_no_choca(client, db, docente):
    guardar(db, fecha=date(2026, 11, 4))

    assert crear(client, docente, datos(db)).status_code == 201


def test_no_se_puede_reservar_en_una_fecha_pasada(client, db, docente):
    response = crear(client, docente, datos(db, fecha="2026-11-01"))

    assert response.status_code == 422
    assert response.json()["detail"] == "La fecha y el horario ya pasaron."


# --- HU-08 · Alumnos y centro de estudiantes ---


@pytest.fixture
def centro(client):
    return login(client, "centro")["token"]


def test_centro_reserva_un_espacio_de_lectura(client, db, centro):
    response = crear(
        client,
        centro,
        datos(db, espacio="Biblioteca - Sala de lectura", motivo="Reunión del centro", catedra=None),
    )

    assert response.status_code == 201, response.text
    assert response.json()["espacio"]["tipo"] == "espacio_lectura"


@pytest.mark.parametrize("espacio", ["Aula 101", "Laboratorio de Computación 1"])
def test_centro_no_puede_reservar_aulas_ni_laboratorios(client, db, centro, espacio):
    response = crear(client, centro, datos(db, espacio=espacio, motivo="Reunión", catedra=None))

    assert response.status_code == 403
    assert db.scalars(select(Reserva)).all() == []


def test_docente_no_puede_reservar_una_sala_de_estudio(client, db, docente):
    assert crear(client, docente, datos(db, espacio="Sala de estudio A")).status_code == 403


def test_la_catedra_que_mande_un_alumno_se_ignora(client, db, alumno):
    response = crear(
        client,
        alumno,
        datos(db, espacio="Sala de estudio A", motivo="Estudio grupal", catedra="Física I"),
    )

    assert response.status_code == 201
    assert response.json()["catedra"] is None


def test_las_salas_tambien_controlan_solapamientos(client, db, alumno, centro):
    sala = datos(db, espacio="Sala de estudio A", motivo="Estudio grupal", catedra=None)
    assert crear(client, alumno, sala).status_code == 201

    # El centro intenta la misma sala media hora después
    response = crear(client, centro, {**sala, "hora_inicio": "10:30", "hora_fin": "11:30"})

    assert response.status_code == 409
    assert "Sala de estudio A" in response.json()["detail"]


# --- HU-10 · Cancelar una reserva (S4-01) ---


def cancelar(client, token, reserva_id):
    return client.post(f"/reservas/{reserva_id}/cancelar", headers=auth(token))


def test_cancelar_una_reserva_propia(client, db, docente):
    reserva = guardar(db)

    response = cancelar(client, docente, reserva.id)

    assert response.status_code == 200, response.text
    assert response.json()["estado"] == "cancelada"
    db.refresh(reserva)
    assert reserva.estado == EstadoReserva.CANCELADA
    # No se borra: queda el historial
    assert db.get(Reserva, reserva.id) is not None


def test_al_cancelar_el_espacio_vuelve_a_estar_libre(client, db, docente):
    reserva = guardar(db)
    params = {"fecha": MANANA.isoformat(), "hora_inicio": "10:00", "hora_fin": "12:00"}
    libres = lambda: {e["nombre"] for e in client.get("/espacios/disponibles", params=params, headers=auth(docente)).json()}
    assert "Aula 101" not in libres()

    cancelar(client, docente, reserva.id)

    assert "Aula 101" in libres()
    # Y se puede volver a reservar en ese horario
    assert crear(client, docente, datos(db)).status_code == 201


def test_la_cancelada_no_aparece_en_mis_reservas(client, db, docente):
    reserva = guardar(db)

    cancelar(client, docente, reserva.id)

    assert client.get("/reservas", headers=auth(docente)).json() == []


def test_no_se_puede_cancelar_una_reserva_ajena(client, db, alumno):
    reserva = guardar(db, username="docente")

    response = cancelar(client, alumno, reserva.id)

    assert response.status_code == 403
    assert response.json()["detail"] == "Solo podés cancelar tus propias reservas."
    db.refresh(reserva)
    assert reserva.estado == EstadoReserva.CONFIRMADA


def test_el_admin_cancela_cualquier_reserva(client, db, admin):
    reserva = guardar(db, username="docente")

    response = cancelar(client, admin, reserva.id)

    assert response.status_code == 200
    assert response.json()["usuario"]["username"] == "docente"


def test_no_se_cancela_dos_veces(client, db, docente):
    reserva = guardar(db)
    cancelar(client, docente, reserva.id)

    response = cancelar(client, docente, reserva.id)

    assert response.status_code == 409
    assert response.json()["detail"] == "La reserva ya estaba cancelada."


@pytest.mark.parametrize(
    "fecha, desde, hasta",
    [
        (date(2026, 11, 1), "10:00", "12:00"),  # ayer
        (HOY, "08:00", "10:00"),               # hoy, ya empezó (son las 9)
        (HOY, "09:00", "10:00"),               # hoy, empieza justo ahora
    ],
)
def test_no_se_cancela_una_reserva_que_ya_empezo_o_paso(client, db, docente, fecha, desde, hasta):
    reserva = guardar(db, fecha=fecha, desde=desde, hasta=hasta)

    response = cancelar(client, docente, reserva.id)

    assert response.status_code == 409
    assert "ya empezó o ya pasó" in response.json()["detail"]


def test_se_cancela_una_de_hoy_que_todavia_no_empezo(client, db, docente):
    reserva = guardar(db, fecha=HOY, desde="10:00", hasta="11:00")

    assert cancelar(client, docente, reserva.id).status_code == 200


def test_cancelar_una_reserva_inexistente(client, docente):
    assert cancelar(client, docente, 9999).status_code == 404


def test_cancelar_sin_sesion(client, db):
    reserva = guardar(db)

    assert client.post(f"/reservas/{reserva.id}/cancelar").status_code == 401


# --- HU-11 · Modificar una reserva (S4-02) ---


def modificar(client, token, reserva_id, **cambios):
    cuerpo = {
        "fecha": MANANA.isoformat(),
        "hora_inicio": "10:00",
        "hora_fin": "12:00",
        "motivo": "Parcial",
        "catedra": "Ingeniería de Software 2",
        **cambios,
    }
    return client.put(f"/reservas/{reserva_id}", json=cuerpo, headers=auth(token))


def test_modificar_fecha_horario_y_motivo(client, db, docente):
    reserva = guardar(db)

    response = modificar(
        client, docente, reserva.id,
        fecha="2026-11-04", hora_inicio="14:00", hora_fin="16:00", motivo="Recuperatorio",
    )

    assert response.status_code == 200, response.text
    db.refresh(reserva)
    assert (reserva.fecha, f"{reserva.hora_inicio:%H:%M}", f"{reserva.hora_fin:%H:%M}") == (
        date(2026, 11, 4), "14:00", "16:00",
    )
    assert reserva.motivo == "Recuperatorio"
    # Sigue siendo la misma reserva, del mismo espacio y confirmada
    assert db.query(Reserva).count() == 1
    assert response.json()["espacio"]["nombre"] == "Aula 101"
    assert response.json()["estado"] == "confirmada"


@pytest.mark.parametrize(
    "desde, hasta",
    [
        ("10:30", "12:30"),  # se corre 30 minutos: se pisa con su horario viejo
        ("10:00", "11:00"),  # se achica
        ("09:00", "13:00"),  # se agranda
    ],
)
def test_moverla_dentro_de_su_propio_horario_no_choca_consigo_misma(client, db, docente, desde, hasta):
    reserva = guardar(db, desde="10:00", hasta="12:00")

    response = modificar(client, docente, reserva.id, hora_inicio=desde, hora_fin=hasta)

    assert response.status_code == 200, response.text


def test_si_choca_con_otra_se_rechaza_y_queda_como_estaba(client, db, docente):
    reserva = guardar(db, desde="10:00", hasta="12:00")
    guardar(db, username="admin", desde="13:00", hasta="15:00", motivo="Otro", catedra=None)

    response = modificar(client, docente, reserva.id, hora_inicio="12:00", hora_fin="14:00", motivo="Otro")

    assert response.status_code == 409
    assert "de 13:00 a 15:00" in response.json()["detail"]
    db.refresh(reserva)
    assert (f"{reserva.hora_inicio:%H:%M}", f"{reserva.hora_fin:%H:%M}", reserva.motivo) == ("10:00", "12:00", "Parcial")


def test_el_horario_viejo_queda_libre_y_el_nuevo_ocupado(client, db, docente):
    reserva = guardar(db, desde="10:00", hasta="12:00")

    modificar(client, docente, reserva.id, hora_inicio="16:00", hora_fin="18:00")

    def libres(desde, hasta):
        params = {"fecha": MANANA.isoformat(), "hora_inicio": desde, "hora_fin": hasta}
        return {e["nombre"] for e in client.get("/espacios/disponibles", params=params, headers=auth(docente)).json()}

    assert "Aula 101" in libres("10:00", "12:00")
    assert "Aula 101" not in libres("16:00", "18:00")


def test_el_docente_sigue_necesitando_catedra_y_motivo_de_la_lista(client, db, docente):
    reserva = guardar(db)

    assert modificar(client, docente, reserva.id, catedra=None).json()["detail"] == "Indicá la cátedra."
    assert modificar(client, docente, reserva.id, motivo="Charla").json()["detail"] == "Elegí el motivo de la lista."


def test_el_alumno_modifica_su_motivo_libre(client, db, alumno):
    reserva = guardar(db, username="alumno", espacio="Sala de estudio A", motivo="Estudio", catedra=None)

    response = modificar(client, alumno, reserva.id, motivo="Estudio para el final", catedra="Física")

    assert response.status_code == 200
    assert response.json()["motivo"] == "Estudio para el final"
    assert response.json()["catedra"] is None
    assert response.json()["requiere_catedra"] is False


def test_el_admin_modifica_la_de_un_docente_con_las_reglas_del_docente(client, db, admin):
    reserva = guardar(db, username="docente")

    sin_catedra = modificar(client, admin, reserva.id, catedra=None)
    con_catedra = modificar(client, admin, reserva.id, hora_inicio="14:00", hora_fin="16:00")

    assert sin_catedra.status_code == 422
    assert con_catedra.status_code == 200
    assert con_catedra.json()["usuario"]["username"] == "docente"
    assert con_catedra.json()["requiere_catedra"] is True


def test_no_se_modifica_una_reserva_ajena(client, db, alumno):
    reserva = guardar(db, username="docente")

    response = modificar(client, alumno, reserva.id)

    assert response.status_code == 403
    assert response.json()["detail"] == "Solo podés modificar tus propias reservas."


def test_no_se_modifica_una_cancelada_ni_una_que_ya_empezo(client, db, docente):
    cancelada = guardar(db, estado=EstadoReserva.CANCELADA)
    empezada = guardar(db, fecha=HOY, desde="08:00", hasta="10:00")

    assert modificar(client, docente, cancelada.id).status_code == 409
    response = modificar(client, docente, empezada.id)
    assert response.status_code == 409
    assert response.json()["detail"] == "La reserva ya empezó o ya pasó: no se puede modificar."


def test_no_se_mueve_a_un_horario_invalido_o_pasado(client, db, docente):
    reserva = guardar(db)

    assert modificar(client, docente, reserva.id, hora_inicio="10:15").status_code == 422
    assert modificar(client, docente, reserva.id, fecha="2026-11-01").json()["detail"] == "La fecha y el horario ya pasaron."


def test_modificar_una_reserva_inexistente(client, docente):
    assert modificar(client, docente, 9999).status_code == 404


def test_obtener_una_reserva_propia(client, db, docente):
    reserva = guardar(db)

    response = client.get(f"/reservas/{reserva.id}", headers=auth(docente))

    assert response.status_code == 200
    assert response.json()["espacio"]["nombre"] == "Aula 101"
    assert response.json()["requiere_catedra"] is True


def test_obtener_una_reserva_ajena_o_inexistente(client, db, alumno, admin):
    reserva = guardar(db, username="docente")

    assert client.get(f"/reservas/{reserva.id}", headers=auth(alumno)).status_code == 403
    assert client.get(f"/reservas/{reserva.id}", headers=auth(admin)).status_code == 200
    assert client.get("/reservas/9999", headers=auth(alumno)).status_code == 404
