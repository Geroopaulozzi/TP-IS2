from app.core.seguridad import generar_token, hashear_password, verificar_password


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
