from datetime import date, time

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_usuario_actual
from app.db.database import get_db
from app.models import Equipamiento, Espacio, Sede, TipoEspacio, Usuario
from app.schemas.espacio import EquipamientoOut, EspacioOut, SedeOut
from app.services import disponibilidad
from app.services.permisos import TIPOS_RESERVABLES

router = APIRouter(tags=["espacios"])


@router.get("/espacios/disponibles", response_model=list[EspacioOut])
def buscar_disponibles(
    fecha: date | None = None,
    hora_inicio: time | None = None,
    hora_fin: time | None = None,
    capacidad_min: int | None = Query(None, ge=1),
    sede_id: int | None = None,
    equipamiento: list[int] = Query([], description="Ids de equipamiento: tiene que tener todos"),
    tipo: TipoEspacio | None = None,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(get_usuario_actual),
):
    """Espacios sin reservas que se solapen con la franja (HU-03), con filtros opcionales (HU-04).

    Solo devuelve los tipos de espacio que el rol del usuario puede reservar (HU-02).
    """
    if fecha is None or hora_inicio is None or hora_fin is None:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY, "Indicá la fecha, la hora de inicio y la de fin."
        )
    error = disponibilidad.error_en_franja(fecha, hora_inicio, hora_fin)
    if error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, error)

    tipos = set(TIPOS_RESERVABLES[usuario.rol])
    if tipo is not None:
        tipos &= {tipo}
    return disponibilidad.espacios_libres(
        db,
        fecha,
        hora_inicio,
        hora_fin,
        tipos=tipos,
        capacidad_min=capacidad_min,
        sede_id=sede_id,
        equipamiento_ids=equipamiento,
    )


# Opciones para los filtros de la pantalla de búsqueda


@router.get("/sedes", response_model=list[SedeOut])
def listar_sedes(db: Session = Depends(get_db), _: Usuario = Depends(get_usuario_actual)):
    return db.scalars(select(Sede).order_by(Sede.nombre)).all()


@router.get("/equipamiento", response_model=list[EquipamientoOut])
def listar_equipamiento(db: Session = Depends(get_db), _: Usuario = Depends(get_usuario_actual)):
    return db.scalars(select(Equipamiento).order_by(Equipamiento.nombre)).all()


@router.get("/espacios/{espacio_id}", response_model=EspacioOut)
def obtener_espacio(
    espacio_id: int,
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_usuario_actual),
):
    """Datos del espacio elegido, para la pantalla de nueva reserva (S3-05)."""
    espacio = db.scalars(
        select(Espacio)
        .where(Espacio.id == espacio_id)
        .options(selectinload(Espacio.sede), selectinload(Espacio.equipamiento))
    ).one_or_none()
    if espacio is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El espacio no existe.")
    return espacio
