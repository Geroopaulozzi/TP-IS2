"""Carga los datos de prueba para desarrollo y para la demo.

Uso (desde backend/):
    python -m app.db.seed

Borra la base local y la vuelve a crear desde cero, así todos tenemos los mismos datos.
"""

from sqlalchemy.orm import Session

from app.core.seguridad import hashear_password
from app.db.database import Base, SessionLocal, engine
from app.models import Equipamiento, Espacio, Rol, Sede, TipoEspacio, Usuario

SEDES = ["Paseo Colón", "Las Heras", "Ciudad Universitaria"]

EQUIPAMIENTO = ["Proyector", "PCs"]

# (sede, nombre, tipo, capacidad, equipamiento)
ESPACIOS = [
    ("Paseo Colón", "Aula 101", TipoEspacio.AULA, 40, ["Proyector"]),
    ("Paseo Colón", "Aula 102", TipoEspacio.AULA, 40, []),
    ("Paseo Colón", "Aula 201", TipoEspacio.AULA, 80, ["Proyector"]),
    ("Paseo Colón", "Aula Magna", TipoEspacio.AULA, 300, ["Proyector"]),
    ("Paseo Colón", "Laboratorio de Computación 1", TipoEspacio.LABORATORIO, 30, ["Proyector", "PCs"]),
    ("Paseo Colón", "Laboratorio de Computación 2", TipoEspacio.LABORATORIO, 25, ["PCs"]),
    ("Paseo Colón", "Sala de estudio A", TipoEspacio.SALA_ESTUDIO, 8, []),
    ("Paseo Colón", "Sala de estudio B", TipoEspacio.SALA_ESTUDIO, 6, ["Proyector"]),
    ("Paseo Colón", "Biblioteca - Sala de lectura", TipoEspacio.ESPACIO_LECTURA, 50, []),
    ("Las Heras", "Aula 1", TipoEspacio.AULA, 60, ["Proyector"]),
    ("Las Heras", "Aula 2", TipoEspacio.AULA, 35, []),
    ("Las Heras", "Aula 3", TipoEspacio.AULA, 120, ["Proyector"]),
    ("Las Heras", "Laboratorio de Física", TipoEspacio.LABORATORIO, 20, []),
    ("Las Heras", "Laboratorio de Química", TipoEspacio.LABORATORIO, 20, ["Proyector"]),
    ("Las Heras", "Sala de estudio 1", TipoEspacio.SALA_ESTUDIO, 10, []),
    ("Las Heras", "Sala de lectura", TipoEspacio.ESPACIO_LECTURA, 30, []),
    ("Ciudad Universitaria", "Aula 10", TipoEspacio.AULA, 50, ["Proyector"]),
    ("Ciudad Universitaria", "Aula 11", TipoEspacio.AULA, 50, []),
    ("Ciudad Universitaria", "Laboratorio de Informática", TipoEspacio.LABORATORIO, 35, ["Proyector", "PCs"]),
    ("Ciudad Universitaria", "Sala de estudio grupal", TipoEspacio.SALA_ESTUDIO, 12, ["Proyector", "PCs"]),
]

# Un usuario por rol para la demo (username, contraseña, nombre, rol).
# Las contraseñas cumplen las reglas de app.core.seguridad.REGLAS_PASSWORD.
# El mail es <username>@reserva.local y ya viene verificado.
# Las credenciales están también en el README del backend.
USUARIOS = [
    ("docente", "Docente.2026", "Laura Gómez", Rol.DOCENTE),
    ("alumno", "Alumno.2026", "Martín Pérez", Rol.ALUMNO),
    ("centro", "Centro.2026", "Centro de Estudiantes", Rol.CENTRO_ESTUDIANTES),
    ("admin", "Admin.2026", "Administración", Rol.ADMIN),
]


def cargar_datos(db: Session) -> None:
    sedes = {nombre: Sede(nombre=nombre) for nombre in SEDES}
    equipamiento = {nombre: Equipamiento(nombre=nombre) for nombre in EQUIPAMIENTO}
    db.add_all([*sedes.values(), *equipamiento.values()])

    for sede, nombre, tipo, capacidad, equipos in ESPACIOS:
        db.add(
            Espacio(
                nombre=nombre,
                tipo=tipo,
                capacidad=capacidad,
                sede=sedes[sede],
                equipamiento=[equipamiento[e] for e in equipos],
            )
        )

    for username, password, nombre, rol in USUARIOS:
        db.add(
            Usuario(
                username=username,
                nombre=nombre,
                email=f"{username}@reserva.local",
                email_verificado=True,
                password_hash=hashear_password(password),
                rol=rol,
            )
        )
    db.commit()


def main() -> None:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        cargar_datos(db)
    print(f"Base cargada: {len(SEDES)} sedes, {len(ESPACIOS)} espacios, {len(USUARIOS)} usuarios.")


if __name__ == "__main__":
    main()
