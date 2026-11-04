"""Los datos mal formados responden 422 con el motivo como texto, no con la lista de FastAPI."""

import pytest

from app.core.errores import mensaje
from tests.conftest import auth, login

BUSQUEDA = {"fecha": "2026-12-01", "hora_inicio": "10:00", "hora_fin": "12:00"}


@pytest.fixture
def token(client):
    return login(client, "docente")["token"]


@pytest.mark.parametrize(
    "filtro, esperado",
    [
        ({"capacidad_min": "abc"}, "La capacidad mínima no es válida."),
        ({"capacidad_min": "0"}, "La capacidad mínima tiene que ser 1 o más."),
        ({"tipo": "rector"}, "El tipo de espacio no es válido."),
        ({"sede_id": "paseo"}, "La sede no es válida."),
        ({"fecha": "mañana"}, "La fecha no es válida."),
    ],
)
def test_filtros_mal_formados_en_la_busqueda(client, token, filtro, esperado):
    response = client.get("/espacios/disponibles", params={**BUSQUEDA, **filtro}, headers=auth(token))

    assert response.status_code == 422
    assert response.json() == {"detail": esperado}


def test_campo_que_falta_en_una_reserva(client, token):
    response = client.post("/reservas", json={"espacio_id": 1}, headers=auth(token))

    assert response.status_code == 422
    assert response.json()["detail"] == "Falta la fecha."


def test_mensaje_propio_de_un_validador(client, token):
    cuerpo = {"espacio_id": 1, **BUSQUEDA, "motivo": "   "}

    response = client.post("/reservas", json=cuerpo, headers=auth(token))

    assert response.json()["detail"] == "Indicá el motivo."


def test_texto_demasiado_largo(client, token):
    cuerpo = {"espacio_id": 1, **BUSQUEDA, "motivo": "x" * 201}

    response = client.post("/reservas", json=cuerpo, headers=auth(token))

    assert response.json()["detail"] == "El motivo puede tener hasta 200 caracteres."


def test_numero_que_tiene_que_ser_positivo(client, token):
    cuerpo = {"espacio_id": 0, **BUSQUEDA, "motivo": "Parcial"}

    response = client.post("/reservas", json=cuerpo, headers=auth(token))

    assert response.json()["detail"] == "El espacio tiene que ser mayor a 0."


def test_campo_sin_nombre_conocido_usa_el_del_campo():
    assert mensaje({"loc": ("body", "otro"), "type": "int_parsing", "msg": "..."}) == "Otro no es válido."
