"""Hash de contraseñas y generación de tokens de sesión.

Usa solo la biblioteca estándar (hashlib + secrets), así no hay que instalar nada más.
"""

import hashlib
import hmac
import secrets

ALGORITMO = "pbkdf2_sha256"
ITERACIONES = 600_000


def hashear_password(password: str) -> str:
    """Devuelve `algoritmo$iteraciones$sal$hash`, que es lo que se guarda en la base."""
    sal = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), sal.encode(), ITERACIONES)
    return f"{ALGORITMO}${ITERACIONES}${sal}${digest.hex()}"


def verificar_password(password: str, password_hash: str) -> bool:
    try:
        algoritmo, iteraciones, sal, esperado = password_hash.split("$")
    except ValueError:
        return False
    if algoritmo != ALGORITMO:
        return False
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), sal.encode(), int(iteraciones))
    # compare_digest tarda lo mismo acierte o no, así no se puede adivinar comparando tiempos
    return hmac.compare_digest(digest.hex(), esperado)


# Reglas para las contraseñas nuevas (registro y restablecer), con el mensaje de cada una
LARGO_MINIMO_PASSWORD = 8

REGLAS_PASSWORD = [
    (lambda p: len(p) >= LARGO_MINIMO_PASSWORD, f"al menos {LARGO_MINIMO_PASSWORD} caracteres"),
    (lambda p: any(c.isupper() for c in p), "una mayúscula"),
    (lambda p: any(c.islower() for c in p), "una minúscula"),
    (lambda p: any(c.isdigit() for c in p), "un número"),
    (lambda p: any(not c.isalnum() and not c.isspace() for c in p), "un carácter especial (por ejemplo ! . _ -)"),
]


def errores_password(password: str) -> list[str]:
    """Devuelve las reglas que la contraseña no cumple. Vacía = contraseña válida."""
    return [mensaje for cumple, mensaje in REGLAS_PASSWORD if not cumple(password)]


def generar_token() -> str:
    return secrets.token_urlsafe(32)
