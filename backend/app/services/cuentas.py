"""Cuentas de usuario: buscarlas por mail y mandarles los links de verificación y de
recuperar la contraseña (HU-15, HU-16)."""

from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import FRONTEND_URL
from app.models import TipoTokenMail, Usuario
from app.services import mail, tokens_mail


def usuario_por_email(db: Session, email: str) -> Usuario | None:
    """Los mails se guardan en minúsculas y sin espacios."""
    return db.scalars(select(Usuario).where(Usuario.email == email.strip().lower())).first()


def texto_duracion(duracion: timedelta) -> str:
    """timedelta(hours=24) -> '24 horas', para decir en el mail cuánto dura el link."""
    horas = duracion // timedelta(hours=1)
    return "1 hora" if horas == 1 else f"{horas} horas"


def _mandar_link(db: Session, usuario: Usuario, tipo: TipoTokenMail, asunto: str, para: str, ruta: str, si_no: str) -> None:
    token = tokens_mail.crear(db, usuario, tipo)
    # Sale de la duración real del link, así el mail nunca dice otra cosa
    vence = texto_duracion(tokens_mail.DURACION[tipo])
    mail.enviar(
        usuario.email,
        asunto,
        f"Hola {usuario.nombre}:\n\n"
        f"Para {para} entrá a este link (vence en {vence}):\n"
        f"{FRONTEND_URL}/{ruta}?token={token}\n\n"
        f"{si_no}",
    )


def mandar_verificacion(db: Session, usuario: Usuario) -> None:
    _mandar_link(
        db, usuario, TipoTokenMail.VERIFICACION,
        asunto="Verificá tu cuenta de Proyecto Reserva",
        para="activar tu cuenta",
        ruta="verificar-mail",
        si_no="Si no creaste una cuenta, ignorá este mail.",
    )


def mandar_restablecer(db: Session, usuario: Usuario) -> None:
    _mandar_link(
        db, usuario, TipoTokenMail.RESTABLECER,
        asunto="Elegí una contraseña nueva para Proyecto Reserva",
        para="elegir una contraseña nueva",
        ruta="restablecer-password",
        si_no="Si no lo pediste, ignorá este mail: tu contraseña sigue siendo la misma.",
    )
