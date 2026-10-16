"""Tokens de un solo uso para los links de los mails."""

import hashlib
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.seguridad import generar_token
from app.models import TipoTokenMail, TokenMail, Usuario

DURACION = {
    TipoTokenMail.VERIFICACION: timedelta(hours=24),
    TipoTokenMail.RESTABLECER: timedelta(hours=1),
}


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def crear(db: Session, usuario: Usuario, tipo: TipoTokenMail) -> str:
    """Guarda el token y devuelve el valor en claro, que es el que va en el link."""
    token = generar_token()
    db.add(
        TokenMail(
            token_hash=_hash(token),
            usuario=usuario,
            tipo=tipo,
            expira_en=datetime.now() + DURACION[tipo],
        )
    )
    return token


def usar(db: Session, token: str, tipo: TipoTokenMail) -> Usuario | None:
    """Marca el token como usado y devuelve su usuario. None si no existe, venció o ya se usó."""
    registro = db.scalars(
        select(TokenMail).where(TokenMail.token_hash == _hash(token), TokenMail.tipo == tipo)
    ).first()
    if registro is None or registro.usado or registro.expira_en < datetime.now():
        return None
    registro.usado = True
    return registro.usuario
