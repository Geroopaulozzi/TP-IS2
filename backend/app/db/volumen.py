"""Datos en volumen para medir el rendimiento de la búsqueda (RNF2, S2-07).

Agrega espacios hasta llegar a `cantidad_espacios` y carga `cantidad_reservas` reservas
confirmadas repartidas en los próximos días, sin solapamientos (como en el uso real).
Usa una semilla fija: todos obtenemos los mismos datos y las mediciones se pueden comparar.
"""

import random
from datetime import date, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Equipamiento, Espacio, EstadoReserva, Reserva, Sede, TipoEspacio, Usuario

MOTIVOS = ["Clase especial", "Parcial", "Recuperatorio", "Otro"]


def cargar_volumen(
    db: Session,
    desde: date,
    cantidad_espacios: int = 200,
    cantidad_reservas: int = 5000,
    dias: int = 30,
    semilla: int = 42,
) -> None:
    """Necesita los datos de prueba ya cargados (sedes, equipamiento y usuarios del seed)."""
    azar = random.Random(semilla)
    sedes = db.scalars(select(Sede)).all()
    equipos = db.scalars(select(Equipamiento)).all()
    usuarios = db.scalars(select(Usuario)).all()

    existentes = db.query(Espacio).count()
    for numero in range(existentes, cantidad_espacios):
        db.add(
            Espacio(
                nombre=f"Espacio {numero + 1}",
                tipo=azar.choice(list(TipoEspacio)),
                capacidad=azar.choice([6, 10, 20, 30, 40, 60, 80, 120]),
                sede=azar.choice(sedes),
                equipamiento=azar.sample(equipos, azar.randint(0, len(equipos))),
            )
        )
    db.flush()
    espacios = db.scalars(select(Espacio)).all()

    # Horarios ocupados por (espacio, día), para no generar reservas que se pisen
    ocupados: dict[tuple[int, date], list[tuple[int, int]]] = {}
    creadas = 0
    while creadas < cantidad_reservas:
        espacio = azar.choice(espacios)
        dia = desde + timedelta(days=azar.randrange(dias))
        # En bloques de 30 minutos, entre las 8:00 y las 23:00 (de 1 a 3 horas)
        inicio = azar.randrange(16, 44)
        fin = min(inicio + azar.randint(2, 6), 46)
        franjas = ocupados.setdefault((espacio.id, dia), [])
        if any(inicio < f and i < fin for i, f in franjas):
            continue
        franjas.append((inicio, fin))
        db.add(
            Reserva(
                espacio_id=espacio.id,
                usuario_id=azar.choice(usuarios).id,
                fecha=dia,
                hora_inicio=time(inicio // 2, 30 * (inicio % 2)),
                hora_fin=time(fin // 2, 30 * (fin % 2)),
                motivo=azar.choice(MOTIVOS),
                estado=EstadoReserva.CONFIRMADA,
            )
        )
        creadas += 1
    db.commit()
