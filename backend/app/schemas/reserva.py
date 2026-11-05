from datetime import date, time

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator

from app.models.enums import EstadoReserva
from app.models.reserva import LARGO_CATEDRA, LARGO_MOTIVO
from app.schemas.auth import UsuarioOut
from app.schemas.espacio import EspacioOut
from app.services import permisos


class CambioReservaIn(BaseModel):
    """Lo que se puede modificar de una reserva (HU-11): todo menos el espacio."""

    fecha: date
    hora_inicio: time
    hora_fin: time
    motivo: str = Field(max_length=LARGO_MOTIVO)
    catedra: str | None = Field(default=None, max_length=LARGO_CATEDRA)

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


class ReservaIn(CambioReservaIn):
    espacio_id: int = Field(gt=0)


class ReservaPeriodicaIn(ReservaIn):
    """Una reserva por semana, el mismo día que `fecha`, hasta `hasta` inclusive (HU-12)."""

    hasta: date


class ReservaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    fecha: date
    hora_inicio: time
    hora_fin: time
    motivo: str
    catedra: str | None
    estado: EstadoReserva
    serie_id: str | None
    espacio: EspacioOut
    usuario: UsuarioOut

    @computed_field
    @property
    def requiere_catedra(self) -> bool:
        """Si la reserva es de un docente, al modificarla la cátedra sigue siendo obligatoria."""
        return permisos.requiere_catedra(self.usuario.rol)
