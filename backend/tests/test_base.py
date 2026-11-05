"""La conexión a la base y el script de datos de prueba (python -m app.db.seed)."""

from datetime import date, timedelta

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.db import database, seed
from app.models import Espacio, Reserva, Usuario


def test_get_db_entrega_una_sesion_y_la_cierra(monkeypatch):
    cerradas = []
    monkeypatch.setattr(Session, "close", lambda self: cerradas.append(self))

    generador = database.get_db()
    sesion = next(generador)
    generador.close()

    assert isinstance(sesion, Session)
    assert cerradas == [sesion]


def test_el_seed_recrea_la_base_con_los_datos_de_prueba(tmp_path, monkeypatch, capsys):
    engine = create_engine(f"sqlite:///{tmp_path / 'reserva.db'}")
    monkeypatch.setattr(seed, "engine", engine)
    monkeypatch.setattr(seed, "SessionLocal", sessionmaker(bind=engine))

    # Dos veces: la segunda borra lo anterior y vuelve a cargar lo mismo
    seed.main()
    seed.main()

    with Session(engine) as db:
        assert db.query(Espacio).count() == len(seed.ESPACIOS)
        assert db.query(Usuario).count() == len(seed.USUARIOS)
        reservas = db.query(Reserva).all()
        assert len(reservas) == len(seed.RESERVAS_DEMO)
        assert min(r.fecha for r in reservas) == date.today() + timedelta(days=1)
    assert "Base cargada" in capsys.readouterr().out
    engine.dispose()
