"""Búsqueda de espacios libres (HU-03, HU-04) y regla de solapamiento (la usa también S3-02)."""

from datetime import date, datetime, time
from threading import Lock

from sqlalchemy import and_, exists, func, select
from sqlalchemy.orm import Session

from app.models import Espacio, EstadoReserva, Reserva, TipoEspacio, espacio_equipamiento
from app.services.consultas import CON_SEDE_Y_EQUIPAMIENTO

# Revisar si hay choque y guardar la reserva tiene que pasar de a un pedido por vez: si no,
# dos pedidos simultáneos para el mismo horario pasan los dos el control y se crean los dos.
# Alcanza con un candado porque el backend corre en un solo proceso (uvicorn sin --workers).
GUARDAR_RESERVAS = Lock()

# Horario de reservas (regla general del backlog): de 8 a 23, en bloques de 30 minutos.
# El frontend tiene las mismas en src/services/horarios.js.
HORA_APERTURA = time(8, 0)
HORA_CIERRE = time(23, 0)
MINUTOS_BLOQUE = 30


def hora_corta(hora: time) -> str:
    """time(8, 0) -> '8:00', como se muestra en los mensajes."""
    return f"{hora.hour}:{hora:%M}"


def ahora() -> datetime:
    """Separado para que los tests puedan fijar la hora."""
    return datetime.now()


def error_en_franja(fecha: date, inicio: time, fin: time) -> str | None:
    """Devuelve por qué la franja no es válida, o None si está bien."""
    for hora in (inicio, fin):
        if hora.minute % MINUTOS_BLOQUE or hora.second or hora.microsecond:
            return (
                f"Los horarios van en bloques de {MINUTOS_BLOQUE} minutos "
                f"(por ejemplo 10:00 o 10:{MINUTOS_BLOQUE:02d})."
            )
    if inicio < HORA_APERTURA or fin > HORA_CIERRE:
        return f"Se puede reservar entre las {hora_corta(HORA_APERTURA)} y las {hora_corta(HORA_CIERRE)}."
    if fin <= inicio:
        return "La hora de fin tiene que ser posterior a la de inicio."
    if datetime.combine(fecha, inicio) <= ahora():
        return "La fecha y el horario ya pasaron."
    return None


def se_solapan(inicio_a: time, fin_a: time, inicio_b: time, fin_b: time) -> bool:
    """Se pisan aunque sea un minuto. Las contiguas (una termina cuando empieza la otra) no."""
    return inicio_a < fin_b and inicio_b < fin_a


def reserva_que_solapa(fecha: date, inicio: time, fin: time):
    """Condición SQL: hay una reserva confirmada del espacio que se pisa con la franja."""
    return exists().where(
        Reserva.espacio_id == Espacio.id,
        Reserva.fecha == fecha,
        Reserva.estado == EstadoReserva.CONFIRMADA,
        # Misma regla que se_solapan()
        and_(Reserva.hora_inicio < fin, inicio < Reserva.hora_fin),
    )


def reserva_solapada(
    db: Session,
    espacio_id: int,
    fecha: date,
    inicio: time,
    fin: time,
    excluir_id: int | None = None,
) -> Reserva | None:
    """Primera reserva confirmada del espacio que se pisa con la franja, si hay (HU-07).

    Al modificar una reserva se excluye a ella misma: moverla dentro de su propio
    horario no es un choque (HU-11).
    """
    consulta = (
        select(Reserva)
        .where(
            Reserva.espacio_id == espacio_id,
            Reserva.fecha == fecha,
            Reserva.estado == EstadoReserva.CONFIRMADA,
        )
        .order_by(Reserva.hora_inicio)
    )
    if excluir_id is not None:
        consulta = consulta.where(Reserva.id != excluir_id)
    reservas = db.scalars(consulta)
    return next(
        (reserva for reserva in reservas if se_solapan(inicio, fin, reserva.hora_inicio, reserva.hora_fin)),
        None,
    )


def espacios_libres(
    db: Session,
    fecha: date,
    inicio: time,
    fin: time,
    tipos: set[TipoEspacio],
    capacidad_min: int | None = None,
    sede_id: int | None = None,
    equipamiento_ids: list[int] | None = None,
) -> list[Espacio]:
    consulta = (
        select(Espacio)
        .where(Espacio.tipo.in_(tipos), ~reserva_que_solapa(fecha, inicio, fin))
        .options(*CON_SEDE_Y_EQUIPAMIENTO)
        # Primero los más chicos que alcanzan: así no se ocupa un aula grande sin necesidad
        .order_by(Espacio.capacidad, Espacio.nombre)
    )
    if capacidad_min is not None:
        consulta = consulta.where(Espacio.capacidad >= capacidad_min)
    if sede_id is not None:
        consulta = consulta.where(Espacio.sede_id == sede_id)
    if equipamiento_ids:
        pedidos = set(equipamiento_ids)
        # Tiene que tener todos los equipos pedidos, no alguno (HU-04)
        con_todos = (
            select(espacio_equipamiento.c.espacio_id)
            .where(espacio_equipamiento.c.equipamiento_id.in_(pedidos))
            .group_by(espacio_equipamiento.c.espacio_id)
            .having(func.count() == len(pedidos))
        )
        consulta = consulta.where(Espacio.id.in_(con_todos))
    return list(db.scalars(consulta))
