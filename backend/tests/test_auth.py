"""HU-01 · Iniciar sesión."""

from datetime import datetime, timedelta

from sqlalchemy import select

from app.models import Rol, Sesion, Usuario
from tests.conftest import auth, login


def test_login_correcto_devuelve_token_y_usuario(client):
    datos = login(client, "docente")

    assert datos["token"]
    assert datos["usuario"]["username"] == "docente"
    assert datos["usuario"]["rol"] == "docente"
    assert "password_hash" not in datos["usuario"]


def test_password_incorrecta_da_mensaje_generico(client):
    response = client.post("/auth/login", json={"username": "docente", "password": "mal"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Usuario o contraseña incorrectos"


def test_usuario_inexistente_da_el_mismo_mensaje(client):
    response = client.post("/auth/login", json={"username": "nadie", "password": "Docente.2026"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Usuario o contraseña incorrectos"


def test_login_sin_datos_da_422(client):
    assert client.post("/auth/login", json={"username": "docente"}).status_code == 422


def test_las_passwords_se_guardan_hasheadas(client, db):
    for usuario in db.scalars(select(Usuario)):
        assert usuario.password_hash != f"{usuario.username.capitalize()}.2026"
        assert usuario.password_hash.startswith("pbkdf2_sha256$")


def test_me_devuelve_el_usuario_logueado(client):
    token = login(client, "alumno")["token"]

    response = client.get("/auth/me", headers=auth(token))

    assert response.status_code == 200
    assert response.json()["usuario"]["rol"] == Rol.ALUMNO


def test_sin_token_responde_401(client):
    response = client.get("/auth/me")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_token_invalido_responde_401(client):
    assert client.get("/auth/me", headers=auth("inventado")).status_code == 401


def test_sesion_vencida_responde_401(client, db):
    usuario = db.scalars(select(Usuario).where(Usuario.username == "docente")).one()
    db.add(Sesion(token="vencido", usuario=usuario, expira_en=datetime.now() - timedelta(minutes=1)))
    db.commit()

    assert client.get("/auth/me", headers=auth("vencido")).status_code == 401


def test_despues_del_logout_el_token_no_sirve(client):
    token = login(client, "docente")["token"]

    assert client.post("/auth/logout", headers=auth(token)).status_code == 204
    assert client.get("/auth/me", headers=auth(token)).status_code == 401
    # Para volver a entrar hay que loguearse de nuevo
    nuevo = login(client, "docente")["token"]
    assert client.get("/auth/me", headers=auth(nuevo)).status_code == 200


def test_logout_cierra_solo_esa_sesion(client):
    pc = login(client, "docente")["token"]
    celular = login(client, "docente")["token"]

    client.post("/auth/logout", headers=auth(pc))

    assert client.get("/auth/me", headers=auth(celular)).status_code == 200


def test_logout_sin_sesion_responde_401(client):
    assert client.post("/auth/logout").status_code == 401


def test_al_iniciar_sesion_se_borran_las_sesiones_vencidas(client, db):
    usuario = db.scalars(select(Usuario).where(Usuario.username == "alumno")).one()
    db.add(Sesion(token="vieja", usuario=usuario, expira_en=datetime.now() - timedelta(days=1)))
    db.add(Sesion(token="vigente", usuario=usuario, expira_en=datetime.now() + timedelta(hours=1)))
    db.commit()

    login(client, "docente")

    assert db.get(Sesion, "vieja") is None
    assert db.get(Sesion, "vigente") is not None
