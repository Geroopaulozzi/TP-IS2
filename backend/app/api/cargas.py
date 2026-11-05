"""Buscar un registro por id o responder 404, para los endpoints que lo necesitan."""

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Espacio, Reserva
from app.services.consultas import CON_SEDE_Y_EQUIPAMIENTO, RESERVA_COMPLETA


def espacio_o_404(db: Session, espacio_id: int) -> Espacio:
    espacio = db.scalars(
        select(Espacio).where(Espacio.id == espacio_id).options(*CON_SEDE_Y_EQUIPAMIENTO)
    ).one_or_none()
    if espacio is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El espacio no existe.")
    return espacio


def reserva_o_404(db: Session, reserva_id: int) -> Reserva:
    reserva = db.scalars(
        select(Reserva).where(Reserva.id == reserva_id).options(*RESERVA_COMPLETA)
    ).one_or_none()
    if reserva is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "La reserva no existe.")
    return reserva
