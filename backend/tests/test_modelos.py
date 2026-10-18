from datetime import date, time

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.db.seed import ESPACIOS, RESERVAS_DEMO, SEDES, USUARIOS, cargar_datos, cargar_reservas_demo
from app.models import Espacio, EstadoReserva, Reserva, Rol, Sede, Usuario


def test_seed_carga_sedes_y_espacios(db):
    cargar_datos(db)

    assert db.query(Sede).count() == len(SEDES)
    assert db.query(Espacio).count() == len(ESPACIOS)


def test_seed_asigna_equipamiento(db):
    cargar_datos(db)

    lab = db.scalars(select(Espacio).where(Espacio.nombre == "Laboratorio de Computación 1")).one()
    assert {e.nombre for e in lab.equipamiento} == {"Proyector", "PCs"}
    assert lab.sede.nombre == "Paseo Colón"


def test_seed_carga_un_usuario_por_rol(db):
    cargar_datos(db)

    assert {u.rol for u in db.scalars(select(Usuario))} == set(Rol)
    assert db.query(Usuario).count() == len(USUARIOS)


def test_reservas_demo_desde_manana_sin_solaparse(db):
    cargar_datos(db)
    hoy = date(2026, 11, 2)

    cargar_reservas_demo(db, hoy)

    reservas = db.scalars(select(Reserva)).all()
    assert len(reservas) == len(RESERVAS_DEMO)
    assert min(r.fecha for r in reservas) == date(2026, 11, 3)
    assert all(r.estado == EstadoReserva.CONFIRMADA for r in reservas)
    # Contigua a propósito: el Aula 201 termina justo cuando empieza la franja de las 10
    aula_201 = next(r for r in reservas if r.espacio.nombre == "Aula 201")
    assert aula_201.hora_fin == time(10, 0)


def test_reserva_nueva_queda_confirmada(db):
    cargar_datos(db)
    usuario = Usuario(
        username="docente1", nombre="Docente", email="d1@x.com", password_hash="x", rol=Rol.DOCENTE
    )
    espacio = db.scalars(select(Espacio)).first()
    reserva = Reserva(
        espacio=espacio,
        usuario=usuario,
        fecha=date(2026, 11, 3),
        hora_inicio=time(10, 0),
        hora_fin=time(12, 0),
        motivo="Parcial",
        catedra="Ingeniería de Software 2",
    )
    db.add(reserva)
    db.commit()

    assert reserva.estado == EstadoReserva.CONFIRMADA
    assert usuario.reservas == [reserva]


def test_reserva_con_fin_antes_del_inicio_falla(db):
    cargar_datos(db)
    usuario = Usuario(
        username="alumno1", nombre="Alumno", email="a1@x.com", password_hash="x", rol=Rol.ALUMNO
    )
    db.add(
        Reserva(
            espacio=db.scalars(select(Espacio)).first(),
            usuario=usuario,
            fecha=date(2026, 11, 3),
            hora_inicio=time(12, 0),
            hora_fin=time(10, 0),
            motivo="Estudio",
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()
