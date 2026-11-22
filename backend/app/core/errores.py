"""Errores de validación como texto, igual que el resto de los errores de la API.

FastAPI responde los datos mal formados (un número que no es número, un campo que falta)
con una lista técnica en inglés. Acá se convierte en una frase en `detail`, así las
pantallas la muestran tal cual y nunca aparece un "Error 422" suelto.
"""

from fastapi import Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError

# Cómo se llama cada campo en las pantallas
NOMBRES = {
    "fecha": "la fecha",
    "hasta": "la fecha de fin",
    "hora_inicio": "la hora de inicio",
    "hora_fin": "la hora de fin",
    "capacidad_min": "la capacidad mínima",
    "sede_id": "la sede",
    "equipamiento": "el equipamiento",
    "tipo": "el tipo de espacio",
    "espacio_id": "el espacio",
    "motivo": "el motivo",
    "catedra": "la cátedra",
    "rol": "el rol",
    "username": "el usuario",
    "password": "la contraseña",
    "email": "el mail",
    "nombre": "el nombre",
    "token": "el link",
}


def mensaje(error: dict) -> str:
    campo = str(error["loc"][-1])
    nombre = NOMBRES.get(campo, campo)
    tipo = error["type"]
    if tipo == "value_error":
        # Mensajes propios de los validadores de los schemas ("Indicá el motivo.")
        return error["msg"].removeprefix("Value error, ")
    if tipo == "missing":
        return f"Falta {nombre}."
    if tipo == "greater_than_equal":
        return f"{nombre.capitalize()} tiene que ser {error['ctx']['ge']} o más."
    if tipo == "greater_than":
        return f"{nombre.capitalize()} tiene que ser mayor a {error['ctx']['gt']}."
    if tipo == "string_too_long":
        return f"{nombre.capitalize()} puede tener hasta {error['ctx']['max_length']} caracteres."
    valido = "válida" if nombre.startswith("la ") else "válido"
    return f"{nombre.capitalize()} no es {valido}."


async def validacion_como_texto(request: Request, exc: RequestValidationError) -> JSONResponse:
    # Si hay varios errores se informa el primero: alcanza para corregir y volver a intentar
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": mensaje(exc.errors()[0])},
    )


async def base_ocupada(request: Request, exc: OperationalError) -> JSONResponse:
    """Si la base sigue ocupada después de esperar (muchos pedidos guardando a la vez), 503 en vez de 500.

    Cualquier otro error de la base se deja pasar como error del servidor.
    """
    if "database is locked" not in str(exc.orig):
        raise exc
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": "Hay muchos pedidos a la vez. Probá de nuevo en unos segundos."},
    )
