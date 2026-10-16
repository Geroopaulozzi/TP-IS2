from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_sesion_actual, get_usuario_actual
from app.core.seguridad import generar_token, hashear_password, verificar_password
from app.db.database import get_db
from app.models import Sesion, Usuario
from app.schemas.auth import LoginIn, LoginOut, PermisosOut, SesionOut, UsuarioOut
from app.services import permisos

router = APIRouter(prefix="/auth", tags=["auth"])

DURACION_SESION = timedelta(hours=8)

# Si el usuario no existe se verifica igual contra este hash, así la respuesta tarda
# lo mismo y no se puede saber qué usuarios existen midiendo tiempos.
HASH_FALSO = hashear_password("no-es-una-password")


def armar_sesion(usuario: Usuario) -> dict:
    return {
        "usuario": UsuarioOut.model_validate(usuario),
        "permisos": PermisosOut(
            tipos_reservables=sorted(permisos.TIPOS_RESERVABLES[usuario.rol]),
            reservas_periodicas=permisos.puede_reservar_periodicas(usuario.rol),
            ve_todas_las_reservas=permisos.ve_todas_las_reservas(usuario.rol),
        ),
    }


@router.post("/login", response_model=LoginOut)
def login(datos: LoginIn, db: Session = Depends(get_db)):
    usuario = db.scalars(select(Usuario).where(Usuario.username == datos.username)).first()
    hash_guardado = usuario.password_hash if usuario else HASH_FALSO
    if not verificar_password(datos.password, hash_guardado) or usuario is None:
        # Mensaje genérico: no dice si falló el usuario o la contraseña (HU-01)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña incorrectos",
        )

    sesion = Sesion(
        token=generar_token(), usuario=usuario, expira_en=datetime.now() + DURACION_SESION
    )
    db.add(sesion)
    db.commit()
    return {"token": sesion.token, **armar_sesion(usuario)}


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(sesion: Sesion = Depends(get_sesion_actual), db: Session = Depends(get_db)):
    db.delete(sesion)
    db.commit()


@router.get("/me", response_model=SesionOut)
def me(usuario: Usuario = Depends(get_usuario_actual)):
    return armar_sesion(usuario)
