from datetime import datetime

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class Sesion(Base):
    """Una sesión iniciada. Cerrar sesión la borra, así el token deja de servir."""

    __tablename__ = "sesiones"

    token: Mapped[str] = mapped_column(String(64), primary_key=True)
    usuario_id: Mapped[int] = mapped_column(
        ForeignKey("usuarios.id", ondelete="CASCADE"), index=True
    )
    expira_en: Mapped[datetime]

    usuario: Mapped["Usuario"] = relationship()
