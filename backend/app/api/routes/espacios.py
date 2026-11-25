from datetime import date, time

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.cargas import espacio_o_404
from app.api.deps import get_usuario_actual, requiere_rol
from app.db.database import get_db
from app.models import Equipamiento, Espacio, Rol, Sede, TipoEspacio, Usuario
from app.schemas.espacio import EquipamientoOut, EspacioIn, EspacioOut, SedeOut
from app.services.consultas import CON_SEDE_Y_EQUIPAMIENTO
from app.services import disponibilidad
from app.services.permisos import TIPOS_RESERVABLES

router = APIRouter(tags=["espacios"])
solo_admin = requiere_rol(Rol.ADMIN)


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
    return espacio_o_404(db, espacio_id)


# --- Gestión de espacios del administrador: alta y modificación. No hay baja, para no
# perder el historial de reservas de un espacio. ---


@router.get("/espacios", response_model=list[EspacioOut])
def listar_espacios(db: Session = Depends(get_db), _: Usuario = Depends(solo_admin)):
    return db.scalars(
        select(Espacio).join(Espacio.sede).order_by(Sede.nombre, Espacio.nombre).options(*CON_SEDE_Y_EQUIPAMIENTO)
    ).all()


@router.post("/espacios", response_model=EspacioOut, status_code=status.HTTP_201_CREATED)
def crear_espacio(datos: EspacioIn, db: Session = Depends(get_db), _: Usuario = Depends(solo_admin)):
    espacio = Espacio()
    _cargar_datos(db, espacio, datos)
    db.add(espacio)
    db.commit()
    return espacio_o_404(db, espacio.id)


@router.put("/espacios/{espacio_id}", response_model=EspacioOut)
def modificar_espacio(
    espacio_id: int, datos: EspacioIn, db: Session = Depends(get_db), _: Usuario = Depends(solo_admin)
):
    espacio = espacio_o_404(db, espacio_id)
    _cargar_datos(db, espacio, datos)
    db.commit()
    return espacio_o_404(db, espacio.id)


def _cargar_datos(db: Session, espacio: Espacio, datos: EspacioIn) -> None:
    """Valida contra la base (sede, equipamiento, nombre repetido) y copia los datos al espacio."""
    if db.get(Sede, datos.sede_id) is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "La sede no existe.")
    ids = set(datos.equipamiento_ids)
    equipamiento = db.scalars(select(Equipamiento).where(Equipamiento.id.in_(ids))).all() if ids else []
    if len(equipamiento) != len(ids):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hay equipamiento que no existe.")
    repetido = db.scalar(
        select(Espacio.id).where(
            Espacio.sede_id == datos.sede_id, Espacio.nombre == datos.nombre, Espacio.id != espacio.id
        )
    )
    if repetido is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Ya hay un espacio llamado {datos.nombre} en esa sede.")
    espacio.nombre = datos.nombre
    espacio.tipo = datos.tipo
    espacio.capacidad = datos.capacidad
    espacio.sede_id = datos.sede_id
    espacio.equipamiento = list(equipamiento)
