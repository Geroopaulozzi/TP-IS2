"""Carga los datos de prueba para desarrollo y para la demo.

Uso (desde backend/):
    python -m app.db.seed

Borra la base local y la vuelve a crear desde cero, así todos tenemos los mismos datos.
Las reservas de prueba se cargan a partir de mañana: correlo de nuevo antes de la demo.
"""

from datetime import date, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.seguridad import hashear_password
from app.db.database import Base, SessionLocal, engine
from app.models import Equipamiento, Espacio, Reserva, Rol, Sede, TipoEspacio, Usuario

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

# Usuarios de la demo (username, contraseña, nombre, rol): uno por rol, y un segundo docente
# y un segundo alumno para mostrar a dos personas reservando lo mismo a la vez.
# Las contraseñas cumplen las reglas de app.core.seguridad.REGLAS_PASSWORD.
# El mail es <username>@reserva.local y ya viene verificado.
# Las credenciales están también en el README del backend.
USUARIOS = [
    ("docente", "Docente.2026", "Laura Gómez", Rol.DOCENTE),
    ("docente2", "Docente2.2026", "Carlos Ruiz", Rol.DOCENTE),
    ("alumno", "Alumno.2026", "Martín Pérez", Rol.ALUMNO),
    ("alumno2", "Alumno2.2026", "Sofía Díaz", Rol.ALUMNO),
    ("centro", "Centro.2026", "Centro de Estudiantes", Rol.CENTRO_ESTUDIANTES),
    ("admin", "Admin.2026", "Administración", Rol.ADMIN),
]

# Reservas para que la demo muestre espacios ocupados (días desde hoy, espacio, desde, hasta,
# usuario, motivo, cátedra). Mañana a las 10 el Aula 101 está ocupada y el Aula 201 queda libre
# justo a esa hora (su reserva termina a las 10: contigua, no se pisa).
RESERVAS_DEMO = [
    (1, "Aula 101", "10:00", "12:00", "docente", "Parcial", "Ingeniería de Software 2"),
    (1, "Aula 201", "08:00", "10:00", "docente", "Clase especial", "Análisis Matemático II"),
    (1, "Laboratorio de Computación 1", "11:00", "13:00", "docente", "Recuperatorio", "Algoritmos y Programación I"),
    (1, "Sala de estudio A", "14:00", "16:00", "alumno", "Estudio grupal", None),
    (1, "Sala de estudio grupal", "10:00", "11:30", "centro", "Reunión del centro", None),
    (2, "Aula Magna", "18:00", "21:00", "docente", "Clase especial", "Física I"),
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


def cargar_reservas_demo(db: Session, hoy: date) -> None:
    """Va aparte de cargar_datos porque las fechas dependen del día: los tests no la usan."""
    espacios = {e.nombre: e for e in db.scalars(select(Espacio))}
    usuarios = {u.username: u for u in db.scalars(select(Usuario))}
    for dias, espacio, desde, hasta, username, motivo, catedra in RESERVAS_DEMO:
        db.add(
            Reserva(
                espacio=espacios[espacio],
                usuario=usuarios[username],
                fecha=hoy + timedelta(days=dias),
                hora_inicio=time.fromisoformat(desde),
                hora_fin=time.fromisoformat(hasta),
                motivo=motivo,
                catedra=catedra,
            )
        )
    db.commit()


def main() -> None:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        cargar_datos(db)
        cargar_reservas_demo(db, date.today())
    print(
        f"Base cargada: {len(SEDES)} sedes, {len(ESPACIOS)} espacios, {len(USUARIOS)} usuarios"
        f" y {len(RESERVAS_DEMO)} reservas a partir de mañana."
    )


if __name__ == "__main__":
    main()
