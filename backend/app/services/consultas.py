"""Qué relaciones cargar junto con cada modelo, para devolverlo completo sin consultas de más."""

from sqlalchemy.orm import selectinload

from app.models import Espacio, Reserva

# Un espacio con su sede y su equipamiento (EspacioOut)
CON_SEDE_Y_EQUIPAMIENTO = (selectinload(Espacio.sede), selectinload(Espacio.equipamiento))

# Una reserva con su espacio completo y quién la hizo (ReservaOut)
RESERVA_COMPLETA = (
    selectinload(Reserva.espacio).selectinload(Espacio.sede),
    selectinload(Reserva.espacio).selectinload(Espacio.equipamiento),
    selectinload(Reserva.usuario),
)
