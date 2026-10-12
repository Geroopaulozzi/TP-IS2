from sqlalchemy import CheckConstraint, Enum, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base
from app.models.enums import TipoEspacio
from app.models.equipamiento import Equipamiento, espacio_equipamiento


class Espacio(Base):
    __tablename__ = "espacios"
    __table_args__ = (
        UniqueConstraint("sede_id", "nombre"),
        CheckConstraint("capacidad > 0"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(100))
    tipo: Mapped[TipoEspacio] = mapped_column(Enum(TipoEspacio))
    capacidad: Mapped[int]
    sede_id: Mapped[int] = mapped_column(ForeignKey("sedes.id"), index=True)

    sede: Mapped["Sede"] = relationship(back_populates="espacios")
    equipamiento: Mapped[list[Equipamiento]] = relationship(secondary=espacio_equipamiento)
    reservas: Mapped[list["Reserva"]] = relationship(back_populates="espacio")
