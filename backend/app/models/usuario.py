from sqlalchemy import Enum, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base
from app.models.enums import Rol

# Largos del username (el registro valida el mínimo; el máximo es el de la columna)
LARGO_MIN_USERNAME = 3
LARGO_MAX_USERNAME = 50


class Usuario(Base):
    __tablename__ = "usuarios"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(LARGO_MAX_USERNAME), unique=True)
    nombre: Mapped[str] = mapped_column(String(100))
    # Se guarda en minúsculas. Se puede iniciar sesión con el username o con el mail.
    email: Mapped[str] = mapped_column(String(255), unique=True)
    # Hasta verificar el mail no se puede iniciar sesión (HU-15)
    email_verificado: Mapped[bool] = mapped_column(default=False)
    # Nunca la contraseña en texto plano: el hash se genera con app.core.seguridad
    password_hash: Mapped[str] = mapped_column(String(255))
    rol: Mapped[Rol] = mapped_column(Enum(Rol))

    reservas: Mapped[list["Reserva"]] = relationship(back_populates="usuario")
