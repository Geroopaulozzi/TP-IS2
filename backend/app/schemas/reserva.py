from datetime import date, time

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import EstadoReserva
from app.schemas.auth import UsuarioOut
from app.schemas.espacio import EspacioOut


class ReservaIn(BaseModel):
    espacio_id: int = Field(gt=0)
    fecha: date
    hora_inicio: time
    hora_fin: time
    motivo: str = Field(max_length=200)
    catedra: str | None = Field(default=None, max_length=100)

    @field_validator("motivo")
    @classmethod
    def motivo_no_vacio(cls, valor: str) -> str:
        valor = valor.strip()
        if not valor:
            raise ValueError("Indicá el motivo.")
        return valor

    @field_validator("catedra")
    @classmethod
    def catedra_limpia(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        valor = valor.strip()
        return valor or None


class ReservaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    fecha: date
    hora_inicio: time
    hora_fin: time
    motivo: str
    catedra: str | None
    estado: EstadoReserva
    espacio: EspacioOut
    usuario: UsuarioOut
