from pydantic import BaseModel, ConfigDict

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
