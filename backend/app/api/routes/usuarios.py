from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import requiere_rol
from app.db.database import get_db
from app.models import Rol, Usuario
from app.schemas.auth import UsuarioOut
from app.schemas.usuario import CambioRolIn

# Gestión de usuarios: solo el administrador
router = APIRouter(prefix="/usuarios", tags=["usuarios"])
solo_admin = requiere_rol(Rol.ADMIN)


@router.get("", response_model=list[UsuarioOut])
def listar(db: Session = Depends(get_db), _: Usuario = Depends(solo_admin)):
    return db.scalars(select(Usuario).order_by(Usuario.nombre)).all()


@router.patch("/{usuario_id}/rol", response_model=UsuarioOut)
def cambiar_rol(
    usuario_id: int,
    datos: CambioRolIn,
    db: Session = Depends(get_db),
    admin: Usuario = Depends(solo_admin),
):
    usuario = db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe ese usuario.")
    if usuario.id == admin.id:
        # Si no, el único admin podría quedarse sin acceso a esta pantalla
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No podés cambiar tu propio rol.")
    usuario.rol = datos.rol
    db.commit()
    return usuario
