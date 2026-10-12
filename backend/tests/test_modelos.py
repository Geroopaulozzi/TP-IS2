from datetime import date, time

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.db.database import Base
from app.db.seed import ESPACIOS, SEDES, cargar_datos
from app.models import Espacio, EstadoReserva, Reserva, Rol, Sede, Usuario


@pytest.fixture
def db():
    # Base en memoria: cada test arranca con una base vacía y no toca reserva.db
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(bind=engine)
    with Session(engine) as session:
        yield session


def test_seed_carga_sedes_y_espacios(db):
    cargar_datos(db)

    assert db.query(Sede).count() == len(SEDES)
    assert db.query(Espacio).count() == len(ESPACIOS)


def test_seed_asigna_equipamiento(db):
    cargar_datos(db)

    lab = db.scalars(select(Espacio).where(Espacio.nombre == "Laboratorio de Computación 1")).one()
    assert {e.nombre for e in lab.equipamiento} == {"Proyector", "PCs"}
    assert lab.sede.nombre == "Paseo Colón"


def test_reserva_nueva_queda_confirmada(db):
    cargar_datos(db)
    usuario = Usuario(username="docente1", nombre="Docente", password_hash="x", rol=Rol.DOCENTE)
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
    usuario = Usuario(username="alumno1", nombre="Alumno", password_hash="x", rol=Rol.ALUMNO)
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
