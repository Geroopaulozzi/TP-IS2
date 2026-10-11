import os

# Base de datos local (SQLite). No se usa ninguna base en la nube.
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./reserva.db")
