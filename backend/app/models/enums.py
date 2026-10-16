import enum


class TipoEspacio(str, enum.Enum):
    AULA = "aula"
    LABORATORIO = "laboratorio"
    SALA_ESTUDIO = "sala_estudio"
    ESPACIO_LECTURA = "espacio_lectura"


class Rol(str, enum.Enum):
    DOCENTE = "docente"
    ALUMNO = "alumno"
    CENTRO_ESTUDIANTES = "centro_estudiantes"
    ADMIN = "admin"


class TipoTokenMail(str, enum.Enum):
    VERIFICACION = "verificacion"
    RESTABLECER = "restablecer"


class EstadoReserva(str, enum.Enum):
    CONFIRMADA = "confirmada"
    CANCELADA = "cancelada"
