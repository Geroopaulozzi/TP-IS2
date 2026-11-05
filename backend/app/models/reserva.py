from datetime import date, time

from sqlalchemy import CheckConstraint, Enum, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base
from app.models.enums import EstadoReserva

# Largos máximos (los usan también los schemas, para validar antes de guardar)
LARGO_MOTIVO = 200
LARGO_CATEDRA = 100


class Reserva(Base):
    __tablename__ = "reservas"
    __table_args__ = (
        CheckConstraint("hora_fin > hora_inicio"),
        # La búsqueda y el control de solapamientos filtran por aula y fecha (RNF2)
        Index("ix_reservas_espacio_fecha", "espacio_id", "fecha"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    espacio_id: Mapped[int] = mapped_column(ForeignKey("espacios.id"))
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"), index=True)
    fecha: Mapped[date]
    hora_inicio: Mapped[time]
    hora_fin: Mapped[time]
    motivo: Mapped[str] = mapped_column(String(LARGO_MOTIVO))
    # Solo para reservas de docentes (RF2)
    catedra: Mapped[str | None] = mapped_column(String(LARGO_CATEDRA))
    # Cancelar no borra la reserva: queda el historial y deja de contar para solapamientos
    estado: Mapped[EstadoReserva] = mapped_column(
        Enum(EstadoReserva), default=EstadoReserva.CONFIRMADA
    )
    # Las reservas periódicas de una misma serie comparten este id (HU-12). Las sueltas, None.
    serie_id: Mapped[str | None] = mapped_column(String(32), index=True)

    espacio: Mapped["Espacio"] = relationship(back_populates="reservas")
    usuario: Mapped["Usuario"] = relationship(back_populates="reservas")
