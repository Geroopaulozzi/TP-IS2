"""HU-03 · Buscar espacios libres por fecha y horario, y HU-04 · Filtrar la búsqueda."""

from datetime import date, datetime, time

import pytest
from sqlalchemy import select

from app.models import Equipamiento, Espacio, EstadoReserva, Reserva, Sede, TipoEspacio, Usuario
from app.services import disponibilidad
from app.services.disponibilidad import ahora as ahora_real  # el fixture hora_fija la reemplaza
from app.services.disponibilidad import error_en_franja, se_solapan
from tests.conftest import auth, login

# Todos los tests corren "el lunes 2/11/2026 a las 9:00" y buscan el martes 3/11
AHORA = datetime(2026, 11, 2, 9, 0)
MARTES = date(2026, 11, 3)


@pytest.fixture(autouse=True)
def hora_fija(monkeypatch):
    monkeypatch.setattr(disponibilidad, "ahora", lambda: AHORA)


@pytest.fixture
def token(client):
    return login(client, "docente")["token"]


def buscar(client, token, fecha=MARTES, desde="10:00", hasta="12:00", **filtros):
    params = {"fecha": fecha.isoformat(), "hora_inicio": desde, "hora_fin": hasta, **filtros}
    return client.get("/espacios/disponibles", params=params, headers=auth(token))


def nombres(response):
    assert response.status_code == 200, response.text
    return {e["nombre"] for e in response.json()}


def reservar(db, nombre_espacio, desde, hasta, fecha=MARTES, estado=EstadoReserva.CONFIRMADA):
    db.add(
        Reserva(
            espacio=db.scalars(select(Espacio).where(Espacio.nombre == nombre_espacio)).one(),
            usuario=db.scalars(select(Usuario).where(Usuario.username == "docente")).one(),
            fecha=fecha,
            hora_inicio=time.fromisoformat(desde),
            hora_fin=time.fromisoformat(hasta),
            motivo="Parcial",
            estado=estado,
        )
    )
    db.commit()


def id_de(db, modelo, nombre):
    return db.scalars(select(modelo).where(modelo.nombre == nombre)).one().id


def test_ahora_es_la_hora_actual():
    assert abs((ahora_real() - datetime.now()).total_seconds()) < 5


# --- Regla de solapamiento (la usa también S3-02) ---


@pytest.mark.parametrize(
    "otra, se_pisan",
    [
        (("10:00", "12:00"), True),   # mismo horario
        (("09:00", "11:00"), True),   # se pisa al inicio
        (("11:00", "13:00"), True),   # se pisa al final
        (("09:00", "13:00"), True),   # la contiene
        (("10:30", "11:30"), True),   # está adentro
        (("08:00", "10:00"), False),  # contigua antes
        (("12:00", "14:00"), False),  # contigua después
        (("14:00", "15:00"), False),  # separada
    ],
)
def test_regla_de_solapamiento(otra, se_pisan):
    inicio, fin = time(10), time(12)
    otra_inicio, otra_fin = (time.fromisoformat(h) for h in otra)

    assert se_solapan(inicio, fin, otra_inicio, otra_fin) is se_pisan
    assert se_solapan(otra_inicio, otra_fin, inicio, fin) is se_pisan


# --- Validación de la franja ---


@pytest.mark.parametrize(
    "fecha, desde, hasta, error",
    [
        (MARTES, "10:15", "12:00", "bloques de 30 minutos"),
        (MARTES, "10:00", "12:45", "bloques de 30 minutos"),
        (MARTES, "07:30", "09:00", "entre las 8:00 y las 23:00"),
        (MARTES, "22:00", "23:30", "entre las 8:00 y las 23:00"),
        (MARTES, "12:00", "10:00", "posterior a la de inicio"),
        (MARTES, "10:00", "10:00", "posterior a la de inicio"),
        (date(2026, 11, 1), "10:00", "12:00", "ya pasaron"),
        (date(2026, 11, 2), "08:00", "10:00", "ya pasaron"),  # hoy, pero a las 8 (son las 9)
        (date(2026, 11, 2), "09:00", "10:00", "ya pasaron"),  # hoy, justo ahora
    ],
)
def test_franjas_invalidas(fecha, desde, hasta, error):
    assert error in error_en_franja(fecha, time.fromisoformat(desde), time.fromisoformat(hasta))


@pytest.mark.parametrize(
    "fecha, desde, hasta",
    [
        (MARTES, "08:00", "23:00"),            # el día entero
        (MARTES, "10:30", "11:00"),            # un bloque de media hora
        (date(2026, 11, 2), "09:30", "10:00"),  # hoy, más tarde
    ],
)
def test_franjas_validas(fecha, desde, hasta):
    assert error_en_franja(fecha, time.fromisoformat(desde), time.fromisoformat(hasta)) is None


# --- Endpoint: datos de entrada ---


def test_sin_sesion_responde_401(client):
    response = client.get(
        "/espacios/disponibles",
        params={"fecha": MARTES.isoformat(), "hora_inicio": "10:00", "hora_fin": "12:00"},
    )
    assert response.status_code == 401


@pytest.mark.parametrize("falta", ["fecha", "hora_inicio", "hora_fin"])
def test_si_falta_un_dato_no_busca(client, token, falta):
    params = {"fecha": MARTES.isoformat(), "hora_inicio": "10:00", "hora_fin": "12:00"}
    del params[falta]

    response = client.get("/espacios/disponibles", params=params, headers=auth(token))

    assert response.status_code == 422
    assert response.json()["detail"] == "Indicá la fecha, la hora de inicio y la de fin."


def test_franja_invalida_da_422_con_el_motivo(client, token):
    response = buscar(client, token, desde="12:00", hasta="10:00")

    assert response.status_code == 422
    assert response.json()["detail"] == "La hora de fin tiene que ser posterior a la de inicio."


def test_fecha_pasada_da_422(client, token):
    response = buscar(client, token, fecha=date(2026, 10, 30))

    assert response.status_code == 422
    assert response.json()["detail"] == "La fecha y el horario ya pasaron."


def test_capacidad_minima_tiene_que_ser_positiva(client, token):
    assert buscar(client, token, capacidad_min=0).status_code == 422


# --- Endpoint: resultados (HU-03) ---


def test_cada_resultado_trae_nombre_tipo_sede_capacidad_y_equipamiento(client, token):
    response = buscar(client, token)

    lab = next(e for e in response.json() if e["nombre"] == "Laboratorio de Computación 1")
    assert lab["tipo"] == "laboratorio"
    assert lab["capacidad"] == 30
    assert lab["sede"]["nombre"] == "Paseo Colón"
    assert {e["nombre"] for e in lab["equipamiento"]} == {"Proyector", "PCs"}


def test_sin_reservas_aparecen_todos_los_espacios_del_rol(client, token, db):
    aulas_y_labs = db.scalars(
        select(Espacio.nombre).where(Espacio.tipo.in_([TipoEspacio.AULA, TipoEspacio.LABORATORIO]))
    ).all()

    assert nombres(buscar(client, token)) == set(aulas_y_labs)


def test_los_resultados_van_de_menor_a_mayor_capacidad(client, token):
    capacidades = [e["capacidad"] for e in buscar(client, token).json()]

    assert capacidades == sorted(capacidades)


@pytest.mark.parametrize(
    "reservada, aparece",
    [
        (("10:00", "12:00"), False),  # mismo horario
        (("09:00", "11:00"), False),  # se pisa al inicio
        (("11:30", "13:00"), False),  # se pisa al final
        (("08:00", "14:00"), False),  # la contiene
        (("10:30", "11:00"), False),  # está adentro
        (("08:00", "10:00"), True),   # contigua antes
        (("12:00", "13:00"), True),   # contigua después
    ],
)
def test_una_reserva_que_se_pisa_saca_el_espacio(client, token, db, reservada, aparece):
    reservar(db, "Aula 101", *reservada)

    assert ("Aula 101" in nombres(buscar(client, token))) is aparece


def test_la_reserva_de_un_espacio_no_afecta_a_los_demas(client, token, db):
    reservar(db, "Aula 101", "10:00", "12:00")

    resultado = nombres(buscar(client, token))

    assert "Aula 101" not in resultado
    assert "Aula 102" in resultado


def test_una_reserva_de_otro_dia_no_cuenta(client, token, db):
    reservar(db, "Aula 101", "10:00", "12:00", fecha=date(2026, 11, 4))

    assert "Aula 101" in nombres(buscar(client, token))


def test_una_reserva_cancelada_no_cuenta(client, token, db):
    reservar(db, "Aula 101", "10:00", "12:00", estado=EstadoReserva.CANCELADA)

    assert "Aula 101" in nombres(buscar(client, token))


def test_sin_espacios_libres_devuelve_lista_vacia(client, token):
    # Nada tiene capacidad para 1000 personas
    response = buscar(client, token, capacidad_min=1000)

    assert response.status_code == 200
    assert response.json() == []


# --- Endpoint: según el rol (HU-02) ---


@pytest.mark.parametrize(
    "username, tipos",
    [
        ("docente", {"aula", "laboratorio"}),
        ("alumno", {"sala_estudio", "espacio_lectura"}),
        ("centro", {"sala_estudio", "espacio_lectura"}),
        ("admin", {"aula", "laboratorio", "sala_estudio", "espacio_lectura"}),
    ],
)
def test_solo_aparecen_los_tipos_que_el_rol_puede_reservar(client, username, tipos):
    token = login(client, username)["token"]

    assert {e["tipo"] for e in buscar(client, token).json()} == tipos


def test_filtrar_por_tipo(client, token):
    response = buscar(client, token, tipo="laboratorio")

    assert {e["tipo"] for e in response.json()} == {"laboratorio"}


def test_filtrar_por_un_tipo_que_el_rol_no_puede_reservar_no_trae_nada(client):
    token = login(client, "alumno")["token"]

    assert buscar(client, token, tipo="aula").json() == []


# --- Endpoint: filtros (HU-04) ---


def test_filtrar_por_capacidad_minima(client, token):
    response = buscar(client, token, capacidad_min=60)

    capacidades = {e["capacidad"] for e in response.json()}
    assert capacidades and min(capacidades) >= 60
    # Incluye los que tienen justo esa capacidad
    assert "Aula 1" in nombres(response)


def test_filtrar_por_sede(client, token, db):
    response = buscar(client, token, sede_id=id_de(db, Sede, "Las Heras"))

    assert {e["sede"]["nombre"] for e in response.json()} == {"Las Heras"}
    assert nombres(response) == {"Aula 1", "Aula 2", "Aula 3", "Laboratorio de Física", "Laboratorio de Química"}


def test_filtrar_por_un_equipo(client, token, db):
    response = buscar(client, token, equipamiento=[id_de(db, Equipamiento, "PCs")])

    assert nombres(response) == {
        "Laboratorio de Computación 1",
        "Laboratorio de Computación 2",
        "Laboratorio de Informática",
    }


def test_con_varios_equipos_tiene_que_tener_todos(client, token, db):
    response = buscar(
        client,
        token,
        equipamiento=[id_de(db, Equipamiento, "PCs"), id_de(db, Equipamiento, "Proyector")],
    )

    # El Laboratorio de Computación 2 tiene PCs pero no proyector
    assert nombres(response) == {"Laboratorio de Computación 1", "Laboratorio de Informática"}


def test_los_filtros_se_combinan(client, token, db):
    reservar(db, "Laboratorio de Computación 1", "11:00", "13:00")

    response = buscar(
        client,
        token,
        capacidad_min=30,
        sede_id=id_de(db, Sede, "Paseo Colón"),
        equipamiento=[id_de(db, Equipamiento, "Proyector")],
    )

    # El Laboratorio de Computación 1 cumple los filtros, pero está reservado
    assert nombres(response) == {"Aula 101", "Aula 201", "Aula Magna"}


# --- Opciones para los filtros ---


def test_lista_las_sedes(client, token):
    response = client.get("/sedes", headers=auth(token))

    assert [s["nombre"] for s in response.json()] == ["Ciudad Universitaria", "Las Heras", "Paseo Colón"]


def test_lista_el_equipamiento(client, token):
    response = client.get("/equipamiento", headers=auth(token))

    assert [e["nombre"] for e in response.json()] == ["PCs", "Proyector"]


@pytest.mark.parametrize("ruta", ["/sedes", "/equipamiento"])
def test_las_opciones_piden_sesion(client, ruta):
    assert client.get(ruta).status_code == 401
