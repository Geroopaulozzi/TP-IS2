from fastapi import FastAPI

from app import models  # noqa: F401  (registra los modelos en Base.metadata)
from app.db.database import Base, engine

# Crea las tablas de los modelos registrados en app/models
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Proyecto Reserva API")

# Los routers de app/api/routes se registran acá con app.include_router(...)


@app.get("/health")
def health():
    return {"status": "ok"}
