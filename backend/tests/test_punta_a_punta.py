"""S2-08 · Tests de punta a punta del backend.

Cada test recorre un flujo completo como lo haría un usuario, pasando por varios endpoints
seguidos (login, permisos por rol y búsqueda), sobre la app real y una base en memoria.
Los tests de cada endpoint por separado están en los otros archivos.
"""

from datetime import date, timedelta

import pytest
from sqlalchemy import select

from app.db.seed import cargar_reservas_demo
from app.models import Usuario
from tests.conftest import auth, login, token_del_mail

MANANA = (date.today() + timedelta(days=1)).isoformat()


def buscar(client, token, **filtros):
    params = {"fecha": MANANA, "hora_inicio": "10:00", "hora_fin": "12:00", **filtros}
    return client.get("/espacios/disponibles", params=params, headers=auth(token))


def tipos_encontrados(client, token):
    response = buscar(client, token)
    assert response.status_code == 200, response.text
    return {e["tipo"] for e in response.json()}


def test_persona_nueva_se_registra_verifica_busca_y_el_admin_la_hace_docente(client, db, mails):
    # 1. Se registra: queda como alumno, sin verificar
    nueva = {"nombre": "Ana Ruiz", "username": "aruiz", "email": "ana@fi.uba.ar", "password": "Segura.2026"}
    assert client.post("/auth/registro", json=nueva).status_code == 201

    # 2. Sin verificar el mail no puede entrar
    credenciales = {"username": "ana@fi.uba.ar", "password": "Segura.2026"}
    assert client.post("/auth/login", json=credenciales).status_code == 403

    # 3. Abre el link del mail y entra con su mail
    token_mail = token_del_mail(mails[-1][2])
    assert client.post("/auth/verificar-mail", json={"token": token_mail}).status_code == 200
    sesion = client.post("/auth/login", json=credenciales).json()
    token = sesion["token"]
    assert sesion["usuario"]["rol"] == "alumno"
    assert set(sesion["permisos"]["tipos_reservables"]) == {"sala_estudio", "espacio_lectura"}

    # 4. Como alumno, busca y solo ve salas de estudio y espacios de lectura
    assert tipos_encontrados(client, token) == {"sala_estudio", "espacio_lectura"}
    # y no puede gestionar usuarios
    assert client.get("/usuarios", headers=auth(token)).status_code == 403

    # 5. El admin le asigna el rol de docente
    token_admin = login(client, "admin")["token"]
    ana = next(u for u in client.get("/usuarios", headers=auth(token_admin)).json() if u["username"] == "aruiz")
    cambio = client.patch(f"/usuarios/{ana['id']}/rol", json={"rol": "docente"}, headers=auth(token_admin))
    assert cambio.status_code == 200

    # 6. Con la misma sesión, ahora ve aulas y laboratorios: los permisos se leen en cada pedido
    assert client.get("/auth/me", headers=auth(token)).json()["permisos"]["reservas_periodicas"] is True
    assert tipos_encontrados(client, token) == {"aula", "laboratorio"}

    # 7. Cierra sesión y ya no puede buscar
    assert client.post("/auth/logout", headers=auth(token)).status_code == 204
    assert buscar(client, token).status_code == 401


def test_olvida_la_contrasena_la_recupera_y_vuelve_a_buscar(client, mails):
    # Tiene una sesión abierta en otra compu
    sesion_vieja = login(client, "docente")["token"]

    # Pide el link, elige una contraseña nueva (la primera no cumple las reglas)
    client.post("/auth/recuperar-password", json={"email": "docente@reserva.local"})
    token_mail = token_del_mail(mails[-1][2])
    debil = client.post("/auth/restablecer-password", json={"token": token_mail, "password": "docente"})
    assert debil.status_code == 422
    nueva = client.post("/auth/restablecer-password", json={"token": token_mail, "password": "Nueva.Clave1"})
    assert nueva.status_code == 200

    # La sesión vieja se cerró y la contraseña vieja ya no sirve
    assert buscar(client, sesion_vieja).status_code == 401
    vieja = client.post("/auth/login", json={"username": "docente", "password": "Docente.2026"})
    assert vieja.status_code == 401

    # Con la nueva entra y busca
    token = login(client, "docente", "Nueva.Clave1")["token"]
    assert buscar(client, token).status_code == 200


def test_docente_busca_con_filtros_sobre_las_reservas_de_la_demo(client, db):
    cargar_reservas_demo(db, date.today())
    token = login(client, "docente")["token"]
    sedes = {s["nombre"]: s["id"] for s in client.get("/sedes", headers=auth(token)).json()}
    equipos = {e["nombre"]: e["id"] for e in client.get("/equipamiento", headers=auth(token)).json()}

    # Mañana de 10 a 12 en Paseo Colón: el Aula 101 y el Lab 1 están reservados, el Aula 201
    # tiene una reserva contigua (de 8 a 10) y aparece libre
    response = buscar(client, token, sede_id=sedes["Paseo Colón"])
    libres = [e["nombre"] for e in response.json()]
    assert "Aula 101" not in libres
    assert "Laboratorio de Computación 1" not in libres
    assert "Aula 201" in libres

    # Afinando: con proyector y lugar para 50 quedan solo las aulas grandes libres
    response = buscar(
        client, token, sede_id=sedes["Paseo Colón"], capacidad_min=50, equipamiento=[equipos["Proyector"]]
    )
    assert [e["nombre"] for e in response.json()] == ["Aula 201", "Aula Magna"]

    # Más tarde, de 12 a 14, el Aula 101 ya está libre
    response = buscar(client, token, sede_id=sedes["Paseo Colón"], hora_inicio="12:00", hora_fin="14:00")
    assert "Aula 101" in [e["nombre"] for e in response.json()]


def test_alumno_y_centro_ven_las_salas_ocupadas_de_la_demo(client, db):
    cargar_reservas_demo(db, date.today())

    for username in ("alumno", "centro"):
        token = login(client, username)["token"]
        libres = {e["nombre"] for e in buscar(client, token).json()}
        # La sala grupal está reservada de 10 a 11:30 por el centro de estudiantes
        assert "Sala de estudio grupal" not in libres
        assert "Sala de estudio A" in libres
        assert all("Aula" not in nombre for nombre in libres)


def test_docente_busca_reserva_y_la_ve_en_mis_reservas(client):
    token = login(client, "docente")["token"]

    # 1. Busca mañana de 10 a 12 y elige el Aula 101
    libres = buscar(client, token).json()
    aula = next(e for e in libres if e["nombre"] == "Aula 101")

    # 2. Abre la pantalla de reserva (los datos del espacio) y confirma
    assert client.get(f"/espacios/{aula['id']}", headers=auth(token)).json()["nombre"] == "Aula 101"
    cuerpo = {
        "espacio_id": aula["id"],
        "fecha": MANANA,
        "hora_inicio": "10:00",
        "hora_fin": "12:00",
        "motivo": "Parcial",
        "catedra": "Ingeniería de Software 2",
    }
    assert client.post("/reservas", json=cuerpo, headers=auth(token)).status_code == 201

    # 3. Ya no aparece libre en la búsqueda, pero sí en el horario siguiente
    assert "Aula 101" not in [e["nombre"] for e in buscar(client, token).json()]
    siguiente = buscar(client, token, hora_inicio="12:00", hora_fin="14:00").json()
    assert "Aula 101" in [e["nombre"] for e in siguiente]

    # 4. Aparece en sus reservas
    mias = client.get("/reservas", headers=auth(token)).json()
    assert [(r["espacio"]["nombre"], r["catedra"]) for r in mias] == [("Aula 101", "Ingeniería de Software 2")]

    # 5. Un horario que se pisa con el suyo se rechaza; el alumno no ve la reserva ajena
    choque = client.post("/reservas", json={**cuerpo, "hora_inicio": "11:00", "hora_fin": "13:00"}, headers=auth(token))
    assert choque.status_code == 409
    token_admin = login(client, "admin")["token"]
    assert client.get("/reservas", headers=auth(login(client, "alumno")["token"])).json() == []

    # 6. El admin la ve, con quién reservó
    todas = client.get("/reservas", headers=auth(token_admin)).json()
    assert [r["usuario"]["username"] for r in todas] == ["docente"]


# --- Permisos de cada rol en todos los endpoints protegidos ---

PROTEGIDOS = [
    ("GET", "/auth/me"),
    ("POST", "/auth/logout"),
    ("GET", "/espacios/disponibles"),
    ("GET", "/espacios/1"),
    ("GET", "/espacios"),
    ("POST", "/espacios"),
    ("PUT", "/espacios/1"),
    ("GET", "/sedes"),
    ("GET", "/equipamiento"),
    ("GET", "/usuarios"),
    ("PATCH", "/usuarios/1/rol"),
    ("GET", "/reservas"),
    ("POST", "/reservas"),
    ("GET", "/reservas/1"),
    ("PUT", "/reservas/1"),
    ("POST", "/reservas/1/cancelar"),
    ("POST", "/reservas/periodicas"),
    ("POST", "/reservas/series/abc/cancelar"),
]


def test_sin_sesion_ningun_endpoint_protegido_responde(client):
    for metodo, ruta in PROTEGIDOS:
        assert client.request(metodo, ruta).status_code == 401, f"{metodo} {ruta}"


# Los únicos que se usan sin sesión: para entrar, crear la cuenta y recuperarla
PUBLICOS = {
    "/health",
    "/auth/login",
    "/auth/registro",
    "/auth/verificar-mail",
    "/auth/reenviar-verificacion",
    "/auth/recuperar-password",
    "/auth/restablecer-password",
}
DOCUMENTACION = {"/openapi.json", "/docs", "/docs/oauth2-redirect", "/redoc"}


def test_todo_endpoint_nuevo_pide_sesion_salvo_los_publicos(client):
    # Si se agrega un endpoint, o es público a propósito (va en PUBLICOS) o se suma a PROTEGIDOS
    rutas = {
        (metodo, ruta.path.replace("{usuario_id}", "1").replace("{espacio_id}", "1").replace("{reserva_id}", "1").replace("{serie_id}", "abc"))
        for ruta in client.app.routes
        if ruta.path not in PUBLICOS | DOCUMENTACION
        for metodo in ruta.methods - {"HEAD"}
    }
    assert rutas == set(PROTEGIDOS)


@pytest.mark.parametrize(
    "username, gestiona_usuarios, tipos",
    [
        ("docente", False, {"aula", "laboratorio"}),
        ("alumno", False, {"sala_estudio", "espacio_lectura"}),
        ("centro", False, {"sala_estudio", "espacio_lectura"}),
        ("admin", True, set()),
    ],
)
def test_cada_rol_puede_hacer_solo_lo_suyo(client, db, username, gestiona_usuarios, tipos):
    sesion = login(client, username)
    token = sesion["token"]

    # Lo que el login le dice al frontend coincide con lo que la API le deja hacer
    assert set(sesion["permisos"]["tipos_reservables"]) == tipos
    assert tipos_encontrados(client, token) == tipos

    # Todos ven las opciones de los filtros
    assert client.get("/sedes", headers=auth(token)).status_code == 200
    assert client.get("/equipamiento", headers=auth(token)).status_code == 200

    # Solo el admin gestiona usuarios, y el login se lo dice a la pantalla
    assert sesion["permisos"]["gestiona_usuarios"] is gestiona_usuarios
    alumno_id = db.scalars(select(Usuario.id).where(Usuario.username == "alumno")).one()
    esperado = 200 if gestiona_usuarios else 403
    assert client.get("/usuarios", headers=auth(token)).status_code == esperado
    cambio = client.patch(f"/usuarios/{alumno_id}/rol", json={"rol": "alumno"}, headers=auth(token))
    assert cambio.status_code == (200 if gestiona_usuarios else 403)
