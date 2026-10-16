import pytest

from app.core.seguridad import (
    errores_password,
    generar_token,
    hashear_password,
    verificar_password,
)
from app.db.seed import USUARIOS


def test_el_hash_no_contiene_la_password():
    password_hash = hashear_password("secreta123")

    assert "secreta123" not in password_hash
    assert password_hash.startswith("pbkdf2_sha256$")


def test_verifica_la_password_correcta_y_rechaza_otra():
    password_hash = hashear_password("secreta123")

    assert verificar_password("secreta123", password_hash)
    assert not verificar_password("Secreta123", password_hash)


def test_la_misma_password_da_hashes_distintos():
    # Cada hash usa una sal al azar
    assert hashear_password("secreta123") != hashear_password("secreta123")


def test_un_hash_mal_formado_no_verifica():
    assert not verificar_password("x", "texto-plano")
    assert not verificar_password("x", "md5$1$sal$hash")


def test_los_tokens_no_se_repiten():
    assert generar_token() != generar_token()


def test_password_que_cumple_todas_las_reglas():
    assert errores_password("Segura.2026") == []


@pytest.mark.parametrize(
    "password, regla",
    [
        ("Ab.1", "al menos 8 caracteres"),
        ("segura.2026", "una mayúscula"),
        ("SEGURA.2026", "una minúscula"),
        ("Segura.abcd", "un número"),
        ("Segura2026", "un carácter especial (por ejemplo ! . _ -)"),
    ],
)
def test_cada_regla_que_falta_se_informa(password, regla):
    assert errores_password(password) == [regla]


def test_informa_todas_las_reglas_que_faltan():
    assert len(errores_password("abc")) == 4


def test_un_espacio_no_cuenta_como_caracter_especial():
    assert "un carácter especial (por ejemplo ! . _ -)" in errores_password("Segura 2026")


def test_las_passwords_del_seed_cumplen_las_reglas():
    for _, password, _, _ in USUARIOS:
        assert errores_password(password) == []
