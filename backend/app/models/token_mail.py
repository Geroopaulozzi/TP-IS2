from datetime import datetime

from sqlalchemy import Enum, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base
from app.models.enums import TipoTokenMail


class TokenMail(Base):
    """Token de un solo uso que va en el link de un mail (verificar cuenta o restablecer contraseña).

    Se guarda el hash del token y no el token, así quien lea la base no puede usar los links.
    """

    __tablename__ = "tokens_mail"

    id: Mapped[int] = mapped_column(primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"))
    tipo: Mapped[TipoTokenMail] = mapped_column(Enum(TipoTokenMail))
    expira_en: Mapped[datetime]
    usado: Mapped[bool] = mapped_column(default=False)

    usuario: Mapped["Usuario"] = relationship()
