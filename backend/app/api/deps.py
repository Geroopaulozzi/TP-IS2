"""Dependencias que comparten los endpoints: usuario logueado y control por rol."""

from datetime import datetime

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models import Rol, Sesion, Usuario

# auto_error=False: si falta el token respondemos 401 nosotros (FastAPI daría 403)
bearer = HTTPBearer(auto_error=False)


def get_sesion_actual(
    credenciales: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> Sesion:
    sesion = db.get(Sesion, credenciales.credentials) if credenciales else None
    if sesion is None or sesion.expira_en < datetime.now():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Tenés que iniciar sesión",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return sesion


def get_usuario_actual(sesion: Sesion = Depends(get_sesion_actual)) -> Usuario:
    return sesion.usuario


def requiere_rol(*roles: Rol):
    """Uso: `usuario: Usuario = Depends(requiere_rol(Rol.ADMIN))`. Responde 403 si el rol no está."""

    def verificar(usuario: Usuario = Depends(get_usuario_actual)) -> Usuario:
        if usuario.rol not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tu rol no tiene permiso para hacer esto",
            )
        return usuario

    return verificar
