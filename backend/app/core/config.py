import os

# Base de datos local (SQLite). No se usa ninguna base en la nube.
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./reserva.db")

# Mails (verificación y recuperar contraseña). En local se mandan a Mailpit;
# si no está corriendo, se muestran en la consola del backend.
SMTP_HOST = os.getenv("SMTP_HOST", "localhost")
SMTP_PORT = int(os.getenv("SMTP_PORT", "1025"))
MAIL_REMITENTE = os.getenv("MAIL_REMITENTE", "Proyecto Reserva <no-responder@reserva.local>")

# Los links de los mails apuntan a pantallas del frontend
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
