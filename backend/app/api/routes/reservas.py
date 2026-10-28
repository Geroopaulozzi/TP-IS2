from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_usuario_actual
from app.db.database import get_db
from app.models import Espacio, EstadoReserva, Reserva, Rol, Usuario
from app.schemas.reserva import ReservaIn, ReservaOut
from app.services import disponibilidad, permisos

router = APIRouter(prefix="/reservas", tags=["reservas"])

# El motivo del docente se elige de esta lista (HU-06). Alumnos y centro escriben el suyo.
MOTIVOS_DOCENTE = ("Clase especial", "Parcial", "Recuperatorio", "Otro")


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

    error = disponibilidad.error_en_franja(datos.fecha, datos.hora_inicio, datos.hora_fin)
    if error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, error)

    catedra = datos.catedra
    if usuario.rol == Rol.DOCENTE:
        if catedra is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Indicá la cátedra.")
        if datos.motivo not in MOTIVOS_DOCENTE:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY, "Elegí el motivo de la lista."
            )
    else:
        catedra = None

    choque = disponibilidad.reserva_solapada(
        db, espacio.id, datos.fecha, datos.hora_inicio, datos.hora_fin
    )
    if choque:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"El espacio {espacio.nombre} ya está reservado de "
            f"{choque.hora_inicio:%H:%M} a {choque.hora_fin:%H:%M}. "
            "Elegí otro horario u otro espacio.",
        )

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
