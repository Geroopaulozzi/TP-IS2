from datetime import datetime
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.api.cargas import reserva_o_404
from app.api.deps import get_usuario_actual
from app.api.reglas_reserva import (
    catedra_segun_rol,
    espacio_reservable,
    fechas_semanales,
    rechazar_si_se_solapa,
    reserva_gestionable,
    validar_franja,
    verificar_dueno,
)
from app.db.database import escritura_exclusiva, get_db
from app.models import Espacio, EstadoReserva, Reserva, Usuario
from app.schemas.reserva import CambioReservaIn, ReservaIn, ReservaOut, ReservaPeriodicaIn
from app.services import disponibilidad, permisos
from app.services.consultas import RESERVA_COMPLETA

router = APIRouter(prefix="/reservas", tags=["reservas"])


@router.get("", response_model=list[ReservaOut])
def listar_reservas(
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(get_usuario_actual),
):
    """Reservas futuras confirmadas del usuario, ordenadas por fecha (HU-09).

    El administrador ve las de todos; el resto, solo las propias.
    """
    ahora = disponibilidad.ahora()
    hoy, hora = ahora.date(), ahora.time()
    consulta = (
        select(Reserva)
        .where(
            Reserva.estado == EstadoReserva.CONFIRMADA,
            or_(
                Reserva.fecha > hoy,
                and_(Reserva.fecha == hoy, Reserva.hora_inicio > hora),
            ),
        )
        .options(*RESERVA_COMPLETA)
        .order_by(Reserva.fecha, Reserva.hora_inicio)
    )
    if not permisos.ve_todas_las_reservas(usuario.rol):
        consulta = consulta.where(Reserva.usuario_id == usuario.id)
    return list(db.scalars(consulta))


@router.post("", response_model=ReservaOut, status_code=status.HTTP_201_CREATED)
def crear_reserva(
    datos: ReservaIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(get_usuario_actual),
):
    """Solicitar una reserva (HU-06) y rechazar los solapamientos (HU-07)."""
    espacio = espacio_reservable(db, datos.espacio_id, usuario)
    validar_franja(datos)
    catedra = catedra_segun_rol(usuario.rol, datos)
    with escritura_exclusiva(db, Espacio, espacio.id):
        rechazar_si_se_solapa(db, espacio, datos)
        reserva = Reserva(
            espacio=espacio,
            usuario=usuario,
            fecha=datos.fecha,
            hora_inicio=datos.hora_inicio,
            hora_fin=datos.hora_fin,
            motivo=datos.motivo,
            catedra=catedra,
        )
        db.add(reserva)
    db.refresh(reserva)
    return reserva


@router.post("/periodicas", response_model=list[ReservaOut], status_code=status.HTTP_201_CREATED)
def crear_reservas_periodicas(
    datos: ReservaPeriodicaIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(get_usuario_actual),
):
    """Reserva el mismo espacio y horario todas las semanas hasta `hasta` (HU-12).

    Todo o nada: si alguna fecha se pisa con otra reserva, no se crea ninguna y el
    mensaje dice qué fechas chocan.
    """
    if not permisos.puede_reservar_periodicas(usuario.rol):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo los docentes pueden hacer reservas periódicas.")
    espacio = espacio_reservable(db, datos.espacio_id, usuario)
    validar_franja(datos)
    catedra = catedra_segun_rol(usuario.rol, datos)
    fechas = fechas_semanales(datos.fecha, datos.hasta)

    with escritura_exclusiva(db, Espacio, espacio.id):
        choques = [
            (fecha, choque)
            for fecha in fechas
            if (choque := disponibilidad.reserva_solapada(db, espacio.id, fecha, datos.hora_inicio, datos.hora_fin))
        ]
        if choques:
            detalle = ", ".join(
                f"{fecha:%d/%m} (reservado de {choque.hora_inicio:%H:%M} a {choque.hora_fin:%H:%M})"
                for fecha, choque in choques
            )
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"No se reservó ninguna fecha: el espacio {espacio.nombre} ya está ocupado el {detalle}.",
            )

        serie_id = uuid4().hex
        reservas = [
            Reserva(
                espacio=espacio,
                usuario=usuario,
                fecha=fecha,
                hora_inicio=datos.hora_inicio,
                hora_fin=datos.hora_fin,
                motivo=datos.motivo,
                catedra=catedra,
                serie_id=serie_id,
            )
            for fecha in fechas
        ]
        db.add_all(reservas)
    return reservas


@router.get("/{reserva_id}", response_model=ReservaOut)
def obtener_reserva(
    reserva_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(get_usuario_actual),
):
    """Una reserva, para la pantalla de modificarla: la propia, o cualquiera si es admin."""
    reserva = reserva_o_404(db, reserva_id)
    verificar_dueno(usuario, reserva, "ver")
    return reserva


@router.put("/{reserva_id}", response_model=ReservaOut)
def modificar_reserva(
    reserva_id: int,
    datos: CambioReservaIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(get_usuario_actual),
):
    """Cambia la fecha, el horario o el motivo de una reserva futura (HU-11).

    Se revalida contra los solapamientos sin contar la propia reserva. Si algo falla,
    la reserva queda como estaba. Las reglas de cátedra y motivo son las del dueño:
    si el admin modifica la reserva de un docente, la cátedra sigue siendo obligatoria.
    """
    reserva = reserva_gestionable(db, reserva_id, usuario, "modificar")
    validar_franja(datos)
    catedra = catedra_segun_rol(reserva.usuario.rol, datos)
    with escritura_exclusiva(db, Espacio, reserva.espacio_id):
        rechazar_si_se_solapa(db, reserva.espacio, datos, excluir_id=reserva.id)
        reserva.fecha = datos.fecha
        reserva.hora_inicio = datos.hora_inicio
        reserva.hora_fin = datos.hora_fin
        reserva.motivo = datos.motivo
        reserva.catedra = catedra
    return reserva


@router.post("/{reserva_id}/cancelar", response_model=ReservaOut)
def cancelar_reserva(
    reserva_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(get_usuario_actual),
):
    """Cancela una reserva futura (HU-10). No se borra: queda cancelada y libera el espacio."""
    reserva = reserva_gestionable(db, reserva_id, usuario, "cancelar")
    reserva.estado = EstadoReserva.CANCELADA
    db.commit()
    return reserva


@router.post("/series/{serie_id}/cancelar", response_model=list[ReservaOut])
def cancelar_serie(
    serie_id: str,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(get_usuario_actual),
):
    """Cancela juntas las reservas de una serie que todavía no empezaron (HU-12).

    Las que ya pasaron quedan como estaban: son historial.
    """
    reservas = db.scalars(
        select(Reserva)
        .where(Reserva.serie_id == serie_id, Reserva.estado == EstadoReserva.CONFIRMADA)
        .options(*RESERVA_COMPLETA)
        .order_by(Reserva.fecha)
    ).all()
    ahora = disponibilidad.ahora()
    futuras = [r for r in reservas if datetime.combine(r.fecha, r.hora_inicio) > ahora]
    if not futuras:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "La serie no tiene reservas futuras para cancelar.")
    verificar_dueno(usuario, futuras[0], "cancelar")
    for reserva in futuras:
        reserva.estado = EstadoReserva.CANCELADA
    db.commit()
    return futuras
