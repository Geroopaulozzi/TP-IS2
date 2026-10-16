from pydantic import BaseModel, ConfigDict

from app.models.enums import Rol, TipoEspacio


class LoginIn(BaseModel):
    username: str
    password: str


class UsuarioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    nombre: str
    rol: Rol


class PermisosOut(BaseModel):
    """Lo que el frontend necesita para no mostrar opciones que el rol no puede usar."""

    tipos_reservables: list[TipoEspacio]
    reservas_periodicas: bool
    ve_todas_las_reservas: bool


class SesionOut(BaseModel):
    usuario: UsuarioOut
    permisos: PermisosOut


class LoginOut(SesionOut):
    token: str
