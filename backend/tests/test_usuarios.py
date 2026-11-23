"""Gestión de usuarios del admin: asignar el rol a las cuentas nuevas (HU-15)."""

import pytest

from app.db.seed import USUARIOS
from app.models import Usuario
from tests.conftest import auth, id_de, login


def test_admin_lista_los_usuarios(client):
    token = login(client, "admin")["token"]

    response = client.get("/usuarios", headers=auth(token))

    assert response.status_code == 200
    assert {u["username"] for u in response.json()} == {username for username, *_ in USUARIOS}
    assert all("password_hash" not in u for u in response.json())


def test_admin_cambia_el_rol_de_un_usuario(client, db):
    token = login(client, "admin")["token"]

    response = client.patch(
        f"/usuarios/{id_de(db, Usuario, 'alumno')}/rol", json={"rol": "docente"}, headers=auth(token)
    )

    assert response.status_code == 200
    assert response.json()["rol"] == "docente"
    # El cambio se ve en los permisos de la próxima consulta
    token_alumno = login(client, "alumno")["token"]
    permisos = client.get("/auth/me", headers=auth(token_alumno)).json()["permisos"]
    assert set(permisos["tipos_reservables"]) == {"aula", "laboratorio"}


def test_admin_no_puede_cambiar_su_propio_rol(client, db):
    token = login(client, "admin")["token"]

    response = client.patch(
        f"/usuarios/{id_de(db, Usuario, 'admin')}/rol", json={"rol": "alumno"}, headers=auth(token)
    )

    assert response.status_code == 400


def test_usuario_inexistente_da_404(client):
    token = login(client, "admin")["token"]

    assert client.patch("/usuarios/999/rol", json={"rol": "alumno"}, headers=auth(token)).status_code == 404


def test_rol_invalido_da_422(client, db):
    token = login(client, "admin")["token"]

    response = client.patch(
        f"/usuarios/{id_de(db, Usuario, 'alumno')}/rol", json={"rol": "rector"}, headers=auth(token)
    )

    assert response.status_code == 422


@pytest.mark.parametrize("username", ["docente", "alumno", "centro"])
def test_solo_el_admin_gestiona_usuarios(client, db, username):
    token = login(client, username)["token"]

    assert client.get("/usuarios", headers=auth(token)).status_code == 403
    response = client.patch(
        f"/usuarios/{id_de(db, Usuario, username)}/rol", json={"rol": "admin"}, headers=auth(token)
    )
    assert response.status_code == 403


def test_sin_sesion_da_401(client):
    assert client.get("/usuarios").status_code == 401


@pytest.mark.parametrize("username, password", [(u, p) for u, p, *_ in USUARIOS])
def test_todos_los_usuarios_de_la_demo_pueden_entrar(client, username, password):
    # Las credenciales del README: dos docentes y dos alumnos para mostrar reservas simultáneas
    assert login(client, username, password)["usuario"]["username"] == username
