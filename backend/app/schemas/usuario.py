from pydantic import BaseModel

from app.models.enums import Rol


class CambioRolIn(BaseModel):
    rol: Rol
