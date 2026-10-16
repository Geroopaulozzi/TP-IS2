"""HU-15 · Registrarse y verificar el mail."""

from datetime import datetime, timedelta

import pytest
from sqlalchemy import select

from app.models import Rol, TokenMail, Usuario
from tests.conftest import login, token_del_mail

NUEVO = {
    "nombre": "Ana Ruiz",
    "username": "aruiz",
    "email": "Ana.Ruiz@fi.uba.ar",
    "password": "Segura.2026",
}


def registrar(client, **cambios):
    return client.post("/auth/registro", json={**NUEVO, **cambios})


def registrar_y_verificar(client, mails):
    registrar(client)
    return client.post("/auth/verificar-mail", json={"token": token_del_mail(mails[-1][2])})


def test_registro_crea_un_alumno_sin_verificar(client, db):
    response = registrar(client)

    assert response.status_code == 201
    usuario = db.scalars(select(Usuario).where(Usuario.username == "aruiz")).one()
    assert usuario.rol == Rol.ALUMNO
    assert usuario.email == "ana.ruiz@fi.uba.ar"  # se guarda en minúsculas
    assert usuario.email_verificado is False
    assert usuario.password_hash != "Segura.2026"


def test_registro_manda_mail_con_link_de_verificacion(client, mails):
    registrar(client)

    destino, asunto, cuerpo = mails[-1]
    assert destino == "ana.ruiz@fi.uba.ar"
    assert "Verificá" in asunto
    assert "http://localhost:5173/verificar-mail?token=" in cuerpo


def test_el_token_no_se_guarda_en_claro(client, db, mails):
    registrar(client)

    token = token_del_mail(mails[-1][2])
    assert db.scalars(select(TokenMail).where(TokenMail.token_hash == token)).first() is None


def test_sin_verificar_no_puede_iniciar_sesion(client):
    registrar(client)

    response = client.post("/auth/login", json={"username": "aruiz", "password": "Segura.2026"})

    assert response.status_code == 403
    assert "verificar tu mail" in response.json()["detail"]


def test_sin_verificar_y_password_mal_da_el_mensaje_generico(client):
    registrar(client)

    response = client.post("/auth/login", json={"username": "aruiz", "password": "Otra.2026"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Usuario o contraseña incorrectos"


def test_verificado_puede_iniciar_sesion_con_usuario_o_mail(client, mails):
    response = registrar_y_verificar(client, mails)

    assert response.status_code == 200
    assert login(client, "aruiz", "Segura.2026")["usuario"]["rol"] == "alumno"
    assert login(client, "ANA.RUIZ@fi.uba.ar", "Segura.2026")["usuario"]["username"] == "aruiz"


def test_el_link_sirve_una_sola_vez(client, mails):
    registrar_y_verificar(client, mails)

    response = client.post("/auth/verificar-mail", json={"token": token_del_mail(mails[-1][2])})

    assert response.status_code == 400


def test_link_vencido_no_verifica(client, db, mails):
    registrar(client)
    for token in db.scalars(select(TokenMail)):
        token.expira_en = datetime.now() - timedelta(minutes=1)
    db.commit()

    response = client.post("/auth/verificar-mail", json={"token": token_del_mail(mails[-1][2])})

    assert response.status_code == 400
    assert "venció" in response.json()["detail"]


def test_token_inventado_no_verifica(client):
    assert client.post("/auth/verificar-mail", json={"token": "inventado"}).status_code == 400


def test_reenviar_verificacion_manda_un_link_nuevo_que_funciona(client, mails):
    registrar(client)

    response = client.post("/auth/reenviar-verificacion", json={"email": "ana.ruiz@fi.uba.ar"})

    assert response.status_code == 202
    assert len(mails) == 2
    assert client.post(
        "/auth/verificar-mail", json={"token": token_del_mail(mails[-1][2])}
    ).status_code == 200


@pytest.mark.parametrize("email", ["nadie@fi.uba.ar", "docente@reserva.local"])
def test_reenviar_no_revela_si_la_cuenta_existe(client, mails, email):
    # Un mail que no existe y uno ya verificado: misma respuesta y no se manda nada
    response = client.post("/auth/reenviar-verificacion", json={"email": email})

    assert response.status_code == 202
    assert response.json()["mensaje"].startswith("Si hay una cuenta")
    assert mails == []


@pytest.mark.parametrize(
    "cambios, mensaje",
    [
        ({"username": "docente"}, "Ya hay una cuenta con ese usuario."),
        ({"email": "DOCENTE@reserva.local"}, "Ya hay una cuenta con ese mail."),
    ],
)
def test_usuario_o_mail_repetido_da_409(client, cambios, mensaje):
    response = registrar(client, **cambios)

    assert response.status_code == 409
    assert response.json()["detail"] == mensaje


@pytest.mark.parametrize(
    "cambios",
    [
        {"nombre": "  "},
        {"username": "ab"},
        {"username": "con@arroba"},
        {"username": "con espacio"},
        {"email": "sin-arroba.com"},
        {"email": "ana@sin-punto"},
    ],
)
def test_datos_invalidos_dan_422(client, mails, cambios):
    response = registrar(client, **cambios)

    assert response.status_code == 422
    assert isinstance(response.json()["detail"], str)
    assert mails == []


def test_password_que_no_cumple_las_reglas_da_422_con_todas_las_que_faltan(client, db):
    response = registrar(client, password="corta")

    assert response.status_code == 422
    detalle = response.json()["detail"]
    assert "al menos 8 caracteres" in detalle
    assert "una mayúscula" in detalle
    assert "un número" in detalle
    assert db.scalars(select(Usuario).where(Usuario.username == "aruiz")).first() is None
