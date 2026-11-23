"""Reglas para crear, modificar y cancelar reservas, compartidas por los endpoints.

Responden con el error HTTP que corresponde (403, 409, 422) y el motivo como texto.
"""

from datetime import date, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.api.cargas import espacio_o_404, reserva_o_404
from app.models import Espacio, EstadoReserva, Reserva, Rol, Usuario
from app.schemas.reserva import CambioReservaIn
from app.services import disponibilidad, permisos

# El motivo del docente se elige de esta lista (HU-06). Alumnos y centro escriben el suyo.
MOTIVOS_DOCENTE = ("Clase especial", "Parcial", "Recuperatorio", "Otro")

# Reservas periódicas: como mucho un cuatrimestre largo, para no bloquear aulas por años (HU-12)
MAX_SEMANAS = 26


def espacio_reservable(db: Session, espacio_id: int, usuario: Usuario) -> Espacio:
    """El espacio, si existe y el rol del usuario puede reservar ese tipo (HU-02)."""
    if not permisos.hace_reservas(usuario.rol):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "El administrador no hace reservas: gestiona las de todos."
        )
    espacio = espacio_o_404(db, espacio_id)
    if not permisos.puede_reservar(usuario.rol, espacio.tipo):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Tu rol no puede reservar este tipo de espacio.")
    return espacio


def validar_franja(datos: CambioReservaIn) -> None:
    error = disponibilidad.error_en_franja(datos.fecha, datos.hora_inicio, datos.hora_fin)
    if error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, error)


def catedra_segun_rol(rol: Rol, datos: CambioReservaIn) -> str | None:
    """Para el docente, cátedra obligatoria y motivo de la lista (HU-06); el resto no lleva cátedra."""
    if rol != Rol.DOCENTE:
        return None
    if datos.catedra is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Indicá la cátedra.")
    if datos.motivo not in MOTIVOS_DOCENTE:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Elegí el motivo de la lista.")
    return datos.catedra


def rechazar_si_se_solapa(
    db: Session, espacio: Espacio, datos: CambioReservaIn, excluir_id: int | None = None
) -> None:
    """409 con el horario que choca (HU-07). Llamarla dentro de escritura_exclusiva (app.db.database)."""
    choque = disponibilidad.reserva_solapada(
        db, espacio.id, datos.fecha, datos.hora_inicio, datos.hora_fin, excluir_id
    )
    if choque:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"El espacio {espacio.nombre} ya está reservado de "
            f"{choque.hora_inicio:%H:%M} a {choque.hora_fin:%H:%M}. "
            "Elegí otro horario u otro espacio.",
        )


def verificar_dueno(usuario: Usuario, reserva: Reserva, accion: str) -> None:
    """403 si la reserva no es del usuario y no es admin (HU-10, HU-11)."""
    if not permisos.puede_gestionar_reserva(usuario.rol, reserva.usuario_id == usuario.id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, f"Solo podés {accion} tus propias reservas.")


def reserva_gestionable(db: Session, reserva_id: int, usuario: Usuario, accion: str) -> Reserva:
    """La reserva, si el usuario puede cancelarla o modificarla: es suya (o es admin),
    sigue confirmada y todavía no empezó."""
    reserva = reserva_o_404(db, reserva_id)
    verificar_dueno(usuario, reserva, accion)
    if reserva.estado == EstadoReserva.CANCELADA:
        raise HTTPException(status.HTTP_409_CONFLICT, "La reserva ya estaba cancelada.")
    if datetime.combine(reserva.fecha, reserva.hora_inicio) <= disponibilidad.ahora():
        raise HTTPException(
            status.HTTP_409_CONFLICT, f"La reserva ya empezó o ya pasó: no se puede {accion}."
        )
    return reserva


def fechas_semanales(desde: date, hasta: date) -> list[date]:
    """Una fecha por semana, el mismo día que `desde`, hasta `hasta` inclusive (HU-12)."""
    if hasta < desde:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY, "La fecha de fin tiene que ser posterior a la primera fecha."
        )
    semanas = (hasta - desde).days // 7 + 1
    if semanas > MAX_SEMANAS:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            f"Una reserva periódica puede tener hasta {MAX_SEMANAS} semanas.",
        )
    return [desde + timedelta(weeks=n) for n in range(semanas)]
