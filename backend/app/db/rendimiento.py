"""Mide cuánto tarda la búsqueda con un volumen realista de datos (RNF2, S2-07).

Uso (desde backend/):
    python -m app.db.rendimiento
    python -m app.db.rendimiento --espacios 500 --reservas 20000

Arma una base aparte en un archivo temporal (no toca reserva.db), la carga con los datos de
prueba más el volumen pedido y llama a GET /espacios/disponibles como lo haría la pantalla.
Termina con error si alguna búsqueda tarda 2 segundos o más.
"""

import argparse
import sys
import tempfile
import time
from datetime import date, timedelta
from pathlib import Path
from statistics import mean

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from app.db.database import Base, get_db
from app.db.seed import cargar_datos
from app.db.volumen import cargar_volumen
from app.main import app
from app.models import Equipamiento, Sede

LIMITE_SEGUNDOS = 2.0
REPETICIONES = 20


def escenarios(db: Session, fecha: date) -> dict[str, dict]:
    """Búsquedas a medir: sin filtros (la que más resultados devuelve) y con todos los filtros."""
    base = {"fecha": fecha.isoformat(), "hora_inicio": "10:00", "hora_fin": "12:00"}
    return {
        "sin filtros": base,
        "con todos los filtros": {
            **base,
            "capacidad_min": 20,
            "sede_id": db.scalars(select(Sede.id)).first(),
            "equipamiento": db.scalars(select(Equipamiento.id)).all(),
            "tipo": "aula",
        },
    }


def medir(client: TestClient, token: str, params: dict) -> list[float]:
    tiempos = []
    for _ in range(REPETICIONES):
        inicio = time.perf_counter()
        response = client.get(
            "/espacios/disponibles", params=params, headers={"Authorization": f"Bearer {token}"}
        )
        tiempos.append(time.perf_counter() - inicio)
        response.raise_for_status()
    return tiempos


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--espacios", type=int, default=200)
    parser.add_argument("--reservas", type=int, default=5000)
    args = parser.parse_args()

    with tempfile.TemporaryDirectory() as carpeta:
        engine = create_engine(f"sqlite:///{Path(carpeta) / 'rendimiento.db'}")
        Base.metadata.create_all(engine)
        Sesion = sessionmaker(bind=engine)

        print(f"Cargando {args.espacios} espacios y {args.reservas} reservas...")
        manana = date.today() + timedelta(days=1)
        with Sesion() as db:
            cargar_datos(db)
            cargar_volumen(db, manana, args.espacios, args.reservas)
            busquedas = escenarios(db, manana + timedelta(days=5))

        def db_rendimiento():
            with Sesion() as db:
                yield db

        app.dependency_overrides[get_db] = db_rendimiento
        try:
            client = TestClient(app)
            # El admin ve los cuatro tipos de espacio: es la búsqueda que más trabaja
            token = client.post(
                "/auth/login", json={"username": "admin", "password": "Admin.2026"}
            ).json()["token"]

            print(f"Cada búsqueda se repite {REPETICIONES} veces. Límite: {LIMITE_SEGUNDOS:.0f} s.\n")
            peor = 0.0
            for nombre, params in busquedas.items():
                tiempos = medir(client, token, params)
                peor = max(peor, max(tiempos))
                print(
                    f"  {nombre:<22} promedio {mean(tiempos) * 1000:7.1f} ms"
                    f"   peor {max(tiempos) * 1000:7.1f} ms"
                )
        finally:
            app.dependency_overrides.clear()
            engine.dispose()

    if peor >= LIMITE_SEGUNDOS:
        print(f"\nNO CUMPLE: la búsqueda más lenta tardó {peor:.2f} s.")
        return 1
    print(f"\nCumple RNF2: la búsqueda más lenta tardó {peor * 1000:.0f} ms (menos de 2 s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
