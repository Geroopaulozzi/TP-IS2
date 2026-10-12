from sqlalchemy import Column, ForeignKey, String, Table
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base

# Tabla intermedia: qué equipamiento tiene cada espacio (muchos a muchos)
espacio_equipamiento = Table(
    "espacio_equipamiento",
    Base.metadata,
    Column("espacio_id", ForeignKey("espacios.id", ondelete="CASCADE"), primary_key=True),
    Column("equipamiento_id", ForeignKey("equipamientos.id", ondelete="CASCADE"), primary_key=True),
)


class Equipamiento(Base):
    __tablename__ = "equipamientos"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(50), unique=True)
