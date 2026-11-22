import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import Engine, create_engine, event, select
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import DATABASE_URL

# Cuánto espera un pedido a que otro termine de escribir antes de rendirse (SQLite)
ESPERA_ESCRITURA_SEGUNDOS = 15

# Opción de conexión que pide empezar la transacción tomando ya el permiso de escritura
ESCRITURA_EXCLUSIVA = "reserva_escritura_exclusiva"

connect_args = (
    {"check_same_thread": False, "timeout": ESPERA_ESCRITURA_SEGUNDOS}
    if DATABASE_URL.startswith("sqlite")
    else {}
)
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# --- Transacciones en SQLite ---
# El driver de SQLite abre las transacciones por su cuenta y siempre "diferidas": toman el
# permiso de escritura recién al escribir. Para poder pedir BEGIN IMMEDIATE (ver
# escritura_exclusiva) el BEGIN lo manda SQLAlchemy. Es la receta de la documentación de
# SQLAlchemy y aplica a todos los motores SQLite, también a los de los tests.


@event.listens_for(Engine, "connect")
def _begin_lo_manda_sqlalchemy(dbapi_connection, _registro) -> None:
    if isinstance(dbapi_connection, sqlite3.Connection):
        dbapi_connection.isolation_level = None


@event.listens_for(Engine, "begin")
def _begin_sqlite(conn) -> None:
    if conn.dialect.name == "sqlite":
        exclusiva = conn.get_execution_options().get(ESCRITURA_EXCLUSIVA, False)
        conn.exec_driver_sql("BEGIN IMMEDIATE" if exclusiva else "BEGIN")


@contextmanager
def escritura_exclusiva(db: Session, tabla, fila_id: int) -> Iterator[None]:
    """Revisar y guardar de a un pedido por vez, aunque el backend corra en varios procesos.

    El bloqueo lo hace la base, que es lo único que comparten todos los procesos:
    - SQLite: la transacción arranca con BEGIN IMMEDIATE, que toma el permiso de escritura
      de la base. Otro pedido que quiera escribir espera a que este termine.
    - PostgreSQL / MySQL: SELECT ... FOR UPDATE bloquea solo la fila indicada (por ejemplo
      el espacio), así los pedidos para otros espacios no esperan. SQLite ignora FOR UPDATE.

    Al salir sin errores guarda (commit); si algo falla deshace todo (rollback) y libera.
    Uso:
        with escritura_exclusiva(db, Espacio, espacio.id):
            revisar que no choque; db.add(...)
    """
    # Lo leído hasta acá (usuario, espacio) fue en una transacción sin bloqueo: se cierra,
    # y la nueva arranca bloqueando. Los objetos se vuelven a leer adentro, ya actualizados.
    db.commit()
    db.connection(execution_options={ESCRITURA_EXCLUSIVA: True})
    db.execute(select(tabla.id).where(tabla.id == fila_id).with_for_update())
    try:
        yield
        db.commit()
    except BaseException:
        db.rollback()
        raise
