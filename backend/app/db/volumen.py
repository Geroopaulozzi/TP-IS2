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
from app.services.disponibilidad import HORA_APERTURA, HORA_CIERRE, MINUTOS_BLOQUE

MOTIVOS = ["Clase especial", "Parcial", "Recuperatorio", "Otro"]
CAPACIDADES = [6, 10, 20, 30, 40, 60, 80, 120]

# Los horarios se generan en bloques de MINUTOS_BLOQUE contados desde las 0:00
# (con bloques de 30 minutos, el 16 es las 8:00 y el 46 las 23:00)
BLOQUES_POR_HORA = 60 // MINUTOS_BLOQUE
PRIMER_BLOQUE = HORA_APERTURA.hour * BLOQUES_POR_HORA
ULTIMO_BLOQUE = HORA_CIERRE.hour * BLOQUES_POR_HORA
# Las reservas duran de 1 a 3 horas y empiezan, como tarde, una hora antes del cierre
DURACION_MIN, DURACION_MAX = 1 * BLOQUES_POR_HORA, 3 * BLOQUES_POR_HORA
ULTIMO_INICIO = ULTIMO_BLOQUE - BLOQUES_POR_HORA


def hora_del_bloque(bloque: int) -> time:
    return time(bloque // BLOQUES_POR_HORA, MINUTOS_BLOQUE * (bloque % BLOQUES_POR_HORA))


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
                capacidad=azar.choice(CAPACIDADES),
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
        inicio = azar.randrange(PRIMER_BLOQUE, ULTIMO_INICIO)
        fin = min(inicio + azar.randint(DURACION_MIN, DURACION_MAX), ULTIMO_BLOQUE)
        franjas = ocupados.setdefault((espacio.id, dia), [])
        if any(inicio < f and i < fin for i, f in franjas):
            continue
        franjas.append((inicio, fin))
        db.add(
            Reserva(
                espacio_id=espacio.id,
                usuario_id=azar.choice(usuarios).id,
                fecha=dia,
                hora_inicio=hora_del_bloque(inicio),
                hora_fin=hora_del_bloque(fin),
                motivo=azar.choice(MOTIVOS),
                estado=EstadoReserva.CONFIRMADA,
            )
        )
        creadas += 1
    db.commit()
