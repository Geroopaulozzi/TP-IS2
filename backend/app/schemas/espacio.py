from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import TipoEspacio


class SedeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str


class EquipamientoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str


class EspacioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str
    tipo: TipoEspacio
    capacidad: int
    sede: SedeOut
    equipamiento: list[EquipamientoOut]


LARGO_NOMBRE_ESPACIO = 100


class EspacioIn(BaseModel):
    """Alta o modificación de un espacio por el administrador. No hay baja."""

    nombre: str = Field(max_length=LARGO_NOMBRE_ESPACIO)
    tipo: TipoEspacio
    capacidad: int = Field(gt=0)
    sede_id: int = Field(gt=0)
    equipamiento_ids: list[int] = []

    @field_validator("nombre")
    @classmethod
    def nombre_no_vacio(cls, valor: str) -> str:
        valor = valor.strip()
        if not valor:
            raise ValueError("Indicá el nombre del espacio.")
        return valor
