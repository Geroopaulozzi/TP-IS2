"""El administrador da de alta y modifica espacios. No hay baja."""

from datetime import date, timedelta

import pytest

from app.models import Equipamiento, Espacio, Sede
from tests.conftest import auth, id_de, login


def nuevo(db, **cambios) -> dict:
    datos = {
        "nombre": "Aula 301",
        "tipo": "aula",
        "capacidad": 50,
        "sede_id": id_de(db, Sede, "Paseo Colón"),
        "equipamiento_ids": [id_de(db, Equipamiento, "Proyector")],
    }
    return {**datos, **cambios}


def test_admin_lista_todos_los_espacios(client, db, admin):
    response = client.get("/espacios", headers=auth(admin))

    assert response.status_code == 200
    assert len(response.json()) == db.query(Espacio).count()
    # Ordenados por sede y nombre, con la sede y el equipamiento
    claves = [(e["sede"]["nombre"], e["nombre"]) for e in response.json()]
    assert claves == sorted(claves)
    assert "equipamiento" in response.json()[0]


def test_admin_crea_un_espacio(client, db, admin):
    response = client.post("/espacios", json=nuevo(db, nombre="  Aula 301  "), headers=auth(admin))

    assert response.status_code == 201
    creado = response.json()
    assert creado["nombre"] == "Aula 301"
    assert creado["sede"]["nombre"] == "Paseo Colón"
    assert [e["nombre"] for e in creado["equipamiento"]] == ["Proyector"]


def test_el_espacio_nuevo_aparece_en_la_busqueda(client, db, admin, docente):
    client.post("/espacios", json=nuevo(db), headers=auth(admin))
    manana = date.today() + timedelta(days=1)

    libres = client.get(
        "/espacios/disponibles",
        params={"fecha": manana, "hora_inicio": "10:00", "hora_fin": "12:00"},
        headers=auth(docente),
    ).json()

    assert "Aula 301" in {e["nombre"] for e in libres}


def test_admin_modifica_un_espacio(client, db, admin):
    aula = id_de(db, Espacio, "Aula 101")

    response = client.put(
        f"/espacios/{aula}",
        json=nuevo(db, nombre="Aula 101", capacidad=45, equipamiento_ids=[]),
        headers=auth(admin),
    )

    assert response.status_code == 200
    assert response.json()["capacidad"] == 45
    assert response.json()["equipamiento"] == []


def test_modificar_conserva_las_reservas_del_espacio(client, db, admin, docente):
    aula = db.get(Espacio, id_de(db, Espacio, "Aula 101"))
    manana = str(date.today() + timedelta(days=1))
    reserva = {"espacio_id": aula.id, "fecha": manana, "hora_inicio": "10:00", "hora_fin": "12:00",
               "motivo": "Parcial", "catedra": "Ingeniería de Software 2"}
    assert client.post("/reservas", json=reserva, headers=auth(docente)).status_code == 201
    db.refresh(aula)
    reservas = len(aula.reservas)

    client.put(f"/espacios/{aula.id}", json=nuevo(db, nombre="Aula 101", capacidad=45), headers=auth(admin))

    db.refresh(aula)
    assert len(aula.reservas) == reservas


def test_nombre_repetido_en_la_misma_sede_da_409(client, db, admin):
    response = client.post("/espacios", json=nuevo(db, nombre="Aula 201"), headers=auth(admin))

    assert response.status_code == 409
    assert response.json()["detail"] == "Ya hay un espacio llamado Aula 201 en esa sede."


def test_modificar_a_un_nombre_que_ya_existe_da_409(client, db, admin):
    response = client.put(
        f"/espacios/{id_de(db, Espacio, 'Aula 101')}", json=nuevo(db, nombre="Aula 201"), headers=auth(admin)
    )

    assert response.status_code == 409


def test_el_mismo_nombre_en_otra_sede_se_acepta(client, db, admin):
    datos = nuevo(db, nombre="Aula 201", sede_id=id_de(db, Sede, "Las Heras"))

    assert client.post("/espacios", json=datos, headers=auth(admin)).status_code == 201


def test_sede_inexistente_da_422(client, db, admin):
    response = client.post("/espacios", json=nuevo(db, sede_id=999), headers=auth(admin))

    assert response.status_code == 422
    assert response.json()["detail"] == "La sede no existe."


def test_equipamiento_inexistente_da_422(client, db, admin):
    response = client.post("/espacios", json=nuevo(db, equipamiento_ids=[999]), headers=auth(admin))

    assert response.status_code == 422
    assert response.json()["detail"] == "Hay equipamiento que no existe."


@pytest.mark.parametrize("cambios", [{"nombre": "   "}, {"capacidad": 0}, {"tipo": "quincho"}])
def test_datos_invalidos_dan_422(client, db, admin, cambios):
    assert client.post("/espacios", json=nuevo(db, **cambios), headers=auth(admin)).status_code == 422


def test_modificar_un_espacio_inexistente_da_404(client, db, admin):
    assert client.put("/espacios/999", json=nuevo(db), headers=auth(admin)).status_code == 404


def test_no_se_puede_borrar_un_espacio(client, db, admin):
    response = client.delete(f"/espacios/{id_de(db, Espacio, 'Aula 101')}", headers=auth(admin))

    assert response.status_code == 405


@pytest.mark.parametrize("username", ["docente", "alumno", "centro"])
def test_solo_el_admin_gestiona_espacios(client, db, username):
    token = login(client, username)["token"]
    aula = id_de(db, Espacio, "Aula 101")

    assert client.get("/espacios", headers=auth(token)).status_code == 403
    assert client.post("/espacios", json=nuevo(db), headers=auth(token)).status_code == 403
    assert client.put(f"/espacios/{aula}", json=nuevo(db), headers=auth(token)).status_code == 403


def test_sin_sesion_da_401(client, db):
    assert client.post("/espacios", json=nuevo(db)).status_code == 401
