from pydantic import BaseModel, ConfigDict

from app.models.enums import Rol, TipoEspacio


class LoginIn(BaseModel):
    # Usuario o mail
    username: str
    password: str


class RegistroIn(BaseModel):
    nombre: str
    username: str
    email: str
    password: str


class TokenIn(BaseModel):
    token: str


class EmailIn(BaseModel):
    email: str


class RestablecerIn(BaseModel):
    token: str
    password: str


class MensajeOut(BaseModel):
    mensaje: str


class UsuarioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    nombre: str
    email: str
    rol: Rol


class PermisosOut(BaseModel):
    """Lo que el frontend necesita para no mostrar opciones que el rol no puede usar."""

    tipos_reservables: list[TipoEspacio]
    hace_reservas: bool
    reservas_periodicas: bool
    ve_todas_las_reservas: bool
    requiere_catedra: bool
    gestiona_usuarios: bool
    gestiona_espacios: bool


class SesionOut(BaseModel):
    usuario: UsuarioOut
    permisos: PermisosOut


class LoginOut(SesionOut):
    token: str
