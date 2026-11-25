"""HU-02 · Acceso según el rol."""

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.api.deps import requiere_rol
from app.api.routes import auth as auth_routes
from app.db.database import get_db
from app.models import Rol, TipoEspacio, Usuario
from app.services.permisos import (
    TIPOS_RESERVABLES,
    gestiona_espacios,
    gestiona_usuarios,
    hace_reservas,
    puede_reservar,
    puede_reservar_periodicas,
    ve_todas_las_reservas,
)
from tests.conftest import auth, login

AULA, LAB = TipoEspacio.AULA, TipoEspacio.LABORATORIO
SALA, LECTURA = TipoEspacio.SALA_ESTUDIO, TipoEspacio.ESPACIO_LECTURA


@pytest.mark.parametrize(
    "rol, permitidos",
    [
        (Rol.DOCENTE, {AULA, LAB}),
        (Rol.ALUMNO, {SALA, LECTURA}),
        (Rol.CENTRO_ESTUDIANTES, {SALA, LECTURA}),
        (Rol.ADMIN, set()),
    ],
)
def test_que_espacios_puede_reservar_cada_rol(rol, permitidos):
    for tipo in TipoEspacio:
        assert puede_reservar(rol, tipo) == (tipo in permitidos)


def test_todos_los_roles_tienen_permisos_definidos():
    assert set(TIPOS_RESERVABLES) == set(Rol)


def test_el_admin_es_el_unico_que_no_hace_reservas():
    assert [r for r in Rol if not hace_reservas(r)] == [Rol.ADMIN]


def test_solo_el_docente_hace_reservas_periodicas():
    assert [r for r in Rol if puede_reservar_periodicas(r)] == [Rol.DOCENTE]


def test_solo_el_admin_gestiona_usuarios():
    assert [r for r in Rol if gestiona_usuarios(r)] == [Rol.ADMIN]


def test_solo_el_admin_gestiona_espacios():
    assert [r for r in Rol if gestiona_espacios(r)] == [Rol.ADMIN]


def test_solo_el_admin_ve_todas_las_reservas():
    assert [r for r in Rol if ve_todas_las_reservas(r)] == [Rol.ADMIN]


def test_me_devuelve_los_permisos_del_rol(client):
    token = login(client, "alumno")["token"]

    permisos = client.get("/auth/me", headers=auth(token)).json()["permisos"]

    assert set(permisos["tipos_reservables"]) == {"sala_estudio", "espacio_lectura"}
    assert permisos["hace_reservas"] is True
    assert permisos["reservas_periodicas"] is False
    assert permisos["ve_todas_las_reservas"] is False
    assert permisos["gestiona_usuarios"] is False
    assert permisos["gestiona_espacios"] is False


def test_login_devuelve_los_permisos_del_admin(client):
    permisos = login(client, "admin")["permisos"]

    assert permisos["tipos_reservables"] == []
    assert permisos["hace_reservas"] is False
    assert permisos["ve_todas_las_reservas"] is True
    assert permisos["gestiona_usuarios"] is True
    assert permisos["gestiona_espacios"] is True


@pytest.fixture
def client_con_ruta_admin(client):
    """App mínima con un endpoint solo para admin, para probar requiere_rol."""
    prueba = FastAPI()
    prueba.include_router(auth_routes.router)

    @prueba.get("/solo-admin")
    def solo_admin(usuario: Usuario = Depends(requiere_rol(Rol.ADMIN))):
        return {"username": usuario.username}

    prueba.dependency_overrides[get_db] = client.app.dependency_overrides[get_db]
    return TestClient(prueba)


@pytest.mark.parametrize("username", ["docente", "alumno", "centro"])
def test_rol_sin_permiso_recibe_403(client_con_ruta_admin, username):
    token = login(client_con_ruta_admin, username)["token"]

    response = client_con_ruta_admin.get("/solo-admin", headers=auth(token))

    assert response.status_code == 403
    assert response.json()["detail"] == "Tu rol no tiene permiso para hacer esto"


def test_rol_con_permiso_pasa(client_con_ruta_admin):
    token = login(client_con_ruta_admin, "admin")["token"]

    response = client_con_ruta_admin.get("/solo-admin", headers=auth(token))

    assert response.status_code == 200
    assert response.json() == {"username": "admin"}


def test_ruta_con_rol_sin_sesion_responde_401(client_con_ruta_admin):
    assert client_con_ruta_admin.get("/solo-admin").status_code == 401
