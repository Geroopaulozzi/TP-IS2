from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError

from app import models  # noqa: F401  (registra los modelos en Base.metadata)
from app.api.routes import auth, espacios, reservas, usuarios
from app.core.errores import validacion_como_texto
from app.db.database import Base, engine

# Crea las tablas de los modelos registrados en app/models
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Proyecto Reserva API")

# Los datos mal formados también responden 422 con el motivo como texto
app.add_exception_handler(RequestValidationError, validacion_como_texto)

# Los routers de app/api/routes se registran acá
app.include_router(auth.router)
app.include_router(usuarios.router)
app.include_router(espacios.router)
app.include_router(reservas.router)


@app.get("/health")
def health():
    return {"status": "ok"}
