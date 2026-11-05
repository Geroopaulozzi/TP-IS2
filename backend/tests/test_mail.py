import logging
from datetime import timedelta

from app.models import TipoTokenMail
from app.services import mail, tokens_mail
from app.services.cuentas import texto_duracion
from app.services.mail import enviar as enviar_real  # el fixture `mails` reemplaza mail.enviar


class SMTPFalso:
    enviados = []

    def __init__(self, host, port, timeout):
        self.destino = (host, port)

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def send_message(self, mensaje):
        SMTPFalso.enviados.append((self.destino, mensaje))


def test_manda_el_mail_al_servidor_smtp(monkeypatch):
    SMTPFalso.enviados = []
    monkeypatch.setattr(mail.smtplib, "SMTP", SMTPFalso)

    enviar_real("ana@fi.uba.ar", "Asunto", "Cuerpo con link")

    (destino, mensaje), = SMTPFalso.enviados
    assert destino == ("localhost", 1025)
    assert mensaje["To"] == "ana@fi.uba.ar"
    assert mensaje["Subject"] == "Asunto"
    assert "Cuerpo con link" in mensaje.get_content()


def test_sin_servidor_de_mail_lo_muestra_en_la_consola(monkeypatch, caplog):
    def sin_servidor(*args, **kwargs):
        raise ConnectionRefusedError

    monkeypatch.setattr(mail.smtplib, "SMTP", sin_servidor)

    with caplog.at_level(logging.WARNING, logger="uvicorn.error"):
        enviar_real("ana@fi.uba.ar", "Asunto", "http://localhost:5173/verificar-mail?token=abc")

    assert "token=abc" in caplog.text


def test_el_mail_dice_la_duracion_real_del_link(client, mails, monkeypatch):
    # Si cambia la duración de los links, el texto del mail cambia con ella
    monkeypatch.setitem(tokens_mail.DURACION, TipoTokenMail.RESTABLECER, timedelta(hours=48))

    client.post("/auth/recuperar-password", json={"email": "docente@reserva.local"})

    assert "vence en 48 horas" in mails[-1][2]


def test_texto_de_la_duracion():
    assert texto_duracion(timedelta(hours=1)) == "1 hora"
    assert texto_duracion(timedelta(hours=24)) == "24 horas"
