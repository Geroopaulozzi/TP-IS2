from datetime import datetime, timedelta
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_usuario_actual
from app.db.database import get_db
from app.models import Espacio, EstadoReserva, Reserva, Rol, Usuario
from app.schemas.reserva import CambioReservaIn, ReservaIn, ReservaOut, ReservaPeriodicaIn
from app.services import disponibilidad, permisos

router = APIRouter(prefix="/reservas", tags=["reservas"])

# El motivo del docente se elige de esta lista (HU-06). Alumnos y centro escriben el suyo.
MOTIVOS_DOCENTE = ("Clase especial", "Parcial", "Recuperatorio", "Otro")

# Lo que hace falta para devolver una reserva completa (ReservaOut) sin consultas de más
CARGAR_RESERVA = (
    selectinload(Reserva.espacio).selectinload(Espacio.sede),
    selectinload(Reserva.espacio).selectinload(Espacio.equipamiento),
    selectinload(Reserva.usuario),
)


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


def reserva_gestionable(db: Session, reserva_id: int, usuario: Usuario, accion: str) -> Reserva:
    """La reserva, si el usuario puede cancelarla o modificarla: es suya (o es admin),
    sigue confirmada y todavía no empezó (HU-10, HU-11)."""
    reserva = db.scalars(
        select(Reserva).where(Reserva.id == reserva_id).options(*CARGAR_RESERVA)
    ).one_or_none()
    if reserva is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "La reserva no existe.")
    if not permisos.puede_gestionar_reserva(usuario.rol, reserva.usuario_id == usuario.id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, f"Solo podés {accion} tus propias reservas.")
    if reserva.estado == EstadoReserva.CANCELADA:
        raise HTTPException(status.HTTP_409_CONFLICT, "La reserva ya estaba cancelada.")
    if datetime.combine(reserva.fecha, reserva.hora_inicio) <= disponibilidad.ahora():
        raise HTTPException(
            status.HTTP_409_CONFLICT, f"La reserva ya empezó o ya pasó: no se puede {accion}."
        )
    return reserva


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
        .options(*CARGAR_RESERVA)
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
    espacio = db.scalars(
        select(Espacio)
        .where(Espacio.id == datos.espacio_id)
        .options(selectinload(Espacio.sede), selectinload(Espacio.equipamiento))
    ).one_or_none()
    if espacio is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El espacio no existe.")

    if not permisos.puede_reservar(usuario.rol, espacio.tipo):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Tu rol no puede reservar este tipo de espacio."
        )

    validar_franja(datos)
    catedra = catedra_segun_rol(usuario.rol, datos)
    with disponibilidad.GUARDAR_RESERVAS:
        rechazar_si_se_solapa(db, espacio, datos)
        reserva = Reserva(
            espacio=espacio,
            usuario=usuario,
            fecha=datos.fecha,
            hora_inicio=datos.hora_inicio,
            hora_fin=datos.hora_fin,
            motivo=datos.motivo,
            catedra=catedra,
            estado=EstadoReserva.CONFIRMADA,
        )
        db.add(reserva)
        db.commit()
    db.refresh(reserva)
    return reserva


@router.get("/{reserva_id}", response_model=ReservaOut)
def obtener_reserva(
    reserva_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(get_usuario_actual),
):
    """Una reserva, para la pantalla de modificarla: la propia, o cualquiera si es admin."""
    reserva = db.scalars(
        select(Reserva).where(Reserva.id == reserva_id).options(*CARGAR_RESERVA)
    ).one_or_none()
    if reserva is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "La reserva no existe.")
    if not permisos.puede_gestionar_reserva(usuario.rol, reserva.usuario_id == usuario.id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo podés ver tus propias reservas.")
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
    with disponibilidad.GUARDAR_RESERVAS:
        rechazar_si_se_solapa(db, reserva.espacio, datos, excluir_id=reserva.id)
        reserva.fecha = datos.fecha
        reserva.hora_inicio = datos.hora_inicio
        reserva.hora_fin = datos.hora_fin
        reserva.motivo = datos.motivo
        reserva.catedra = catedra
        db.commit()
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


# --- Reservas periódicas (HU-12) ---

# Como mucho un cuatrimestre largo: que no se puedan bloquear aulas por años
MAX_SEMANAS = 26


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
    espacio = db.scalars(
        select(Espacio)
        .where(Espacio.id == datos.espacio_id)
        .options(selectinload(Espacio.sede), selectinload(Espacio.equipamiento))
    ).one_or_none()
    if espacio is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El espacio no existe.")
    if not permisos.puede_reservar(usuario.rol, espacio.tipo):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Tu rol no puede reservar este tipo de espacio.")

    validar_franja(datos)
    catedra = catedra_segun_rol(usuario.rol, datos)
    if datos.hasta < datos.fecha:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY, "La fecha de fin tiene que ser posterior a la primera fecha."
        )
    fechas = []
    fecha = datos.fecha
    while fecha <= datos.hasta:
        fechas.append(fecha)
        fecha += timedelta(weeks=1)
    if len(fechas) > MAX_SEMANAS:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            f"Una reserva periódica puede tener hasta {MAX_SEMANAS} semanas.",
        )

    with disponibilidad.GUARDAR_RESERVAS:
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
                estado=EstadoReserva.CONFIRMADA,
                serie_id=serie_id,
            )
            for fecha in fechas
        ]
        db.add_all(reservas)
        db.commit()
    return reservas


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
        .options(*CARGAR_RESERVA)
        .order_by(Reserva.fecha)
    ).all()
    ahora = disponibilidad.ahora()
    futuras = [r for r in reservas if datetime.combine(r.fecha, r.hora_inicio) > ahora]
    if not futuras:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "La serie no tiene reservas futuras para cancelar.")
    if not permisos.puede_gestionar_reserva(usuario.rol, futuras[0].usuario_id == usuario.id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo podés cancelar tus propias reservas.")
    for reserva in futuras:
        reserva.estado = EstadoReserva.CANCELADA
    db.commit()
    return futuras
