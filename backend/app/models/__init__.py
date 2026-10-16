# Importar todos los modelos acá para que queden registrados en Base.metadata
from app.models.enums import EstadoReserva, Rol, TipoEspacio
from app.models.equipamiento import Equipamiento, espacio_equipamiento
from app.models.espacio import Espacio
from app.models.reserva import Reserva
from app.models.sede import Sede
from app.models.sesion import Sesion
from app.models.usuario import Usuario

__all__ = [
    "Equipamiento",
    "Espacio",
    "EstadoReserva",
    "Reserva",
    "Rol",
    "Sede",
    "Sesion",
    "TipoEspacio",
    "Usuario",
    "espacio_equipamiento",
]
