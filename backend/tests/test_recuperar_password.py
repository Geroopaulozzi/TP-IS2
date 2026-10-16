"""HU-16 · Recuperar la contraseña."""

from datetime import datetime, timedelta

import pytest
from sqlalchemy import select

from app.models import TipoTokenMail, TokenMail
from tests.conftest import auth, login, token_del_mail

NUEVA = "Nueva.Clave1"


def pedir_link(client, mails, email="docente@reserva.local"):
    client.post("/auth/recuperar-password", json={"email": email})
    return token_del_mail(mails[-1][2])


def restablecer(client, token, password=NUEVA):
    return client.post("/auth/restablecer-password", json={"token": token, "password": password})


def test_pedir_recuperacion_manda_mail_con_link(client, mails):
    response = client.post("/auth/recuperar-password", json={"email": "Docente@reserva.local"})

    assert response.status_code == 202
    destino, asunto, cuerpo = mails[-1]
    assert destino == "docente@reserva.local"
    assert "contraseña nueva" in asunto
    assert "http://localhost:5173/restablecer-password?token=" in cuerpo


def test_mail_inexistente_da_el_mismo_mensaje_y_no_manda_nada(client, mails):
    existe = client.post("/auth/recuperar-password", json={"email": "docente@reserva.local"})
    no_existe = client.post("/auth/recuperar-password", json={"email": "nadie@fi.uba.ar"})

    assert no_existe.status_code == existe.status_code == 202
    assert no_existe.json() == existe.json()
    assert len(mails) == 1


def test_restablecer_cambia_la_password(client, mails):
    token = pedir_link(client, mails)

    response = restablecer(client, token)

    assert response.status_code == 200
    assert login(client, "docente", NUEVA)["usuario"]["username"] == "docente"
    vieja = client.post("/auth/login", json={"username": "docente", "password": "Docente.2026"})
    assert vieja.status_code == 401


def test_restablecer_cierra_todas_las_sesiones(client, mails):
    sesion_abierta = login(client, "docente")["token"]
    otro_usuario = login(client, "alumno")["token"]

    restablecer(client, pedir_link(client, mails))

    assert client.get("/auth/me", headers=auth(sesion_abierta)).status_code == 401
    assert client.get("/auth/me", headers=auth(otro_usuario)).status_code == 200


def test_el_link_sirve_una_sola_vez(client, mails):
    token = pedir_link(client, mails)
    restablecer(client, token)

    assert restablecer(client, token, "Otra.Clave2").status_code == 400


def test_link_vencido_no_sirve(client, db, mails):
    token = pedir_link(client, mails)
    for registro in db.scalars(select(TokenMail)):
        registro.expira_en = datetime.now() - timedelta(minutes=1)
    db.commit()

    response = restablecer(client, token)

    assert response.status_code == 400
    assert "venció" in response.json()["detail"]


def test_el_link_vence_en_una_hora(client, db, mails):
    pedir_link(client, mails)

    registro = db.scalars(select(TokenMail)).one()
    assert registro.tipo == TipoTokenMail.RESTABLECER
    assert timedelta(minutes=59) < registro.expira_en - datetime.now() <= timedelta(hours=1)


def test_un_link_de_verificacion_no_sirve_para_restablecer(client, mails):
    client.post(
        "/auth/registro",
        json={"nombre": "Ana", "username": "ana", "email": "ana@fi.uba.ar", "password": "Segura.2026"},
    )

    assert restablecer(client, token_del_mail(mails[-1][2])).status_code == 400


@pytest.mark.parametrize("password", ["corta", "sinmayuscula.1", "SinNumero.", "SinEspecial1"])
def test_password_nueva_tiene_que_cumplir_las_reglas(client, mails, password):
    token = pedir_link(client, mails)

    response = restablecer(client, token, password)

    assert response.status_code == 422
    assert response.json()["detail"].startswith("La contraseña tiene que tener")
    # El link no se gastó: se puede usar con una contraseña válida
    assert restablecer(client, token).status_code == 200


def test_restablecer_verifica_el_mail_de_una_cuenta_nueva(client, mails):
    client.post(
        "/auth/registro",
        json={"nombre": "Ana", "username": "ana", "email": "ana@fi.uba.ar", "password": "Segura.2026"},
    )

    restablecer(client, pedir_link(client, mails, "ana@fi.uba.ar"))

    assert login(client, "ana", NUEVA)["usuario"]["rol"] == "alumno"
