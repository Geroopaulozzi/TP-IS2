"""Qué puede hacer cada rol (reglas generales del backlog, HU-02)."""

from app.models.enums import Rol, TipoEspacio

TIPOS_RESERVABLES: dict[Rol, frozenset[TipoEspacio]] = {
    Rol.DOCENTE: frozenset({TipoEspacio.AULA, TipoEspacio.LABORATORIO}),
    Rol.ALUMNO: frozenset({TipoEspacio.SALA_ESTUDIO, TipoEspacio.ESPACIO_LECTURA}),
    Rol.CENTRO_ESTUDIANTES: frozenset({TipoEspacio.SALA_ESTUDIO, TipoEspacio.ESPACIO_LECTURA}),
    # El administrador no reserva: gestiona las reservas de todos y los usuarios
    Rol.ADMIN: frozenset(),
}


def resumen(rol: Rol) -> dict:
    """Todos los permisos de un rol, para mandárselos al frontend (PermisosOut)."""
    return {
        "tipos_reservables": sorted(TIPOS_RESERVABLES[rol]),
        "hace_reservas": hace_reservas(rol),
        "reservas_periodicas": puede_reservar_periodicas(rol),
        "ve_todas_las_reservas": ve_todas_las_reservas(rol),
        "requiere_catedra": requiere_catedra(rol),
        "gestiona_usuarios": gestiona_usuarios(rol),
        "gestiona_espacios": gestiona_espacios(rol),
    }


def puede_reservar(rol: Rol, tipo: TipoEspacio) -> bool:
    return tipo in TIPOS_RESERVABLES[rol]


def hace_reservas(rol: Rol) -> bool:
    """Si el rol reserva algún tipo de espacio. Sin ninguno, no ve la búsqueda ni reserva."""
    return bool(TIPOS_RESERVABLES[rol])


def puede_reservar_periodicas(rol: Rol) -> bool:
    return rol == Rol.DOCENTE


def requiere_catedra(rol: Rol) -> bool:
    """Solo la solicitud del docente lleva cátedra (HU-06)."""
    return rol == Rol.DOCENTE


def ve_todas_las_reservas(rol: Rol) -> bool:
    """El administrador ve y cancela las reservas de todos; el resto, solo las suyas."""
    return rol == Rol.ADMIN


def gestiona_usuarios(rol: Rol) -> bool:
    """Ver los usuarios y cambiarles el rol (HU-15): solo el administrador."""
    return rol == Rol.ADMIN


def gestiona_espacios(rol: Rol) -> bool:
    """Dar de alta y modificar aulas y demás espacios: solo el administrador. Borrar no se puede."""
    return rol == Rol.ADMIN


def puede_gestionar_reserva(usuario_rol: Rol, es_propia: bool) -> bool:
    """Cancelar (y más adelante modificar) una reserva: la propia, o cualquiera si es admin (HU-10)."""
    return es_propia or usuario_rol == Rol.ADMIN
