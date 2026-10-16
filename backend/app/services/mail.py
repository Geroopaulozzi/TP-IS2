"""Envío de mails. En local van a Mailpit (http://localhost:8025); si no está, a la consola."""

import logging
import smtplib
from email.message import EmailMessage

from app.core.config import MAIL_REMITENTE, SMTP_HOST, SMTP_PORT

logger = logging.getLogger("uvicorn.error")


def enviar(destino: str, asunto: str, cuerpo: str) -> None:
    mensaje = EmailMessage()
    mensaje["From"] = MAIL_REMITENTE
    mensaje["To"] = destino
    mensaje["Subject"] = asunto
    mensaje.set_content(cuerpo)
    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=3) as smtp:
            smtp.send_message(mensaje)
    except OSError:
        # Sin servidor de mail igual se puede seguir: el link queda en la consola
        logger.warning(
            "No hay servidor de mail en %s:%s. Mail para %s:\n%s\n%s",
            SMTP_HOST, SMTP_PORT, destino, asunto, cuerpo,
        )
