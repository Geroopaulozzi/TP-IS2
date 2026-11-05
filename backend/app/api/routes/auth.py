import re
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_sesion_actual, get_usuario_actual
from app.core.config import FRONTEND_URL
from app.core.seguridad import (
    errores_password,
    generar_token,
    hashear_password,
    verificar_password,
)
from app.db.database import get_db
from app.models import Rol, Sesion, TipoTokenMail, Usuario
from app.schemas.auth import (
    EmailIn,
    LoginIn,
    LoginOut,
    MensajeOut,
    PermisosOut,
    RegistroIn,
    RestablecerIn,
    SesionOut,
    TokenIn,
    UsuarioOut,
)
from app.services import mail, permisos, tokens_mail

router = APIRouter(prefix="/auth", tags=["auth"])

DURACION_SESION = timedelta(hours=8)

# Si el usuario no existe se verifica igual contra este hash, así la respuesta tarda
# lo mismo y no se puede saber qué usuarios existen midiendo tiempos.
HASH_FALSO = hashear_password("no-es-una-password")

PATRON_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
# Sin @, así no se confunde con un mail al iniciar sesión
PATRON_USERNAME = re.compile(r"^[A-Za-z0-9._-]{3,50}$")

MENSAJE_REENVIO = "Si hay una cuenta sin verificar con ese mail, te mandamos el link de nuevo."
MENSAJE_RECUPERAR = "Si hay una cuenta con ese mail, te mandamos un link para elegir una contraseña nueva."


def armar_sesion(usuario: Usuario) -> dict:
    return {
        "usuario": UsuarioOut.model_validate(usuario),
        "permisos": PermisosOut(
            tipos_reservables=sorted(permisos.TIPOS_RESERVABLES[usuario.rol]),
            reservas_periodicas=permisos.puede_reservar_periodicas(usuario.rol),
            ve_todas_las_reservas=permisos.ve_todas_las_reservas(usuario.rol),
            requiere_catedra=permisos.requiere_catedra(usuario.rol),
            gestiona_usuarios=permisos.gestiona_usuarios(usuario.rol),
        ),
    }


def validar_password_nueva(password: str) -> None:
    errores = errores_password(password)
    if errores:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La contraseña tiene que tener " + ", ".join(errores) + ".",
        )


def enviar_mail_verificacion(db: Session, usuario: Usuario) -> None:
    token = tokens_mail.crear(db, usuario, TipoTokenMail.VERIFICACION)
    mail.enviar(
        usuario.email,
        "Verificá tu cuenta de Proyecto Reserva",
        f"Hola {usuario.nombre}:\n\n"
        f"Para activar tu cuenta entrá a este link (vence en 24 horas):\n"
        f"{FRONTEND_URL}/verificar-mail?token={token}\n\n"
        "Si no creaste una cuenta, ignorá este mail.",
    )


@router.post("/login", response_model=LoginOut)
def login(datos: LoginIn, db: Session = Depends(get_db)):
    identificador = datos.username.strip()
    usuario = db.scalars(
        select(Usuario).where(
            or_(Usuario.username == identificador, Usuario.email == identificador.lower())
        )
    ).first()
    hash_guardado = usuario.password_hash if usuario else HASH_FALSO
    if not verificar_password(datos.password, hash_guardado) or usuario is None:
        # Mensaje genérico: no dice si falló el usuario o la contraseña (HU-01)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña incorrectos",
        )
    if not usuario.email_verificado:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tenés que verificar tu mail antes de iniciar sesión. Revisá tu casilla.",
        )

    # De paso se borran las sesiones vencidas, así la tabla no crece para siempre
    db.execute(delete(Sesion).where(Sesion.expira_en < datetime.now()))
    sesion = Sesion(
        token=generar_token(), usuario=usuario, expira_en=datetime.now() + DURACION_SESION
    )
    db.add(sesion)
    db.commit()
    return {"token": sesion.token, **armar_sesion(usuario)}


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(sesion: Sesion = Depends(get_sesion_actual), db: Session = Depends(get_db)):
    db.delete(sesion)
    db.commit()


@router.get("/me", response_model=SesionOut)
def me(usuario: Usuario = Depends(get_usuario_actual)):
    return armar_sesion(usuario)


@router.post("/registro", response_model=MensajeOut, status_code=status.HTTP_201_CREATED)
def registro(datos: RegistroIn, db: Session = Depends(get_db)):
    nombre, username, email = datos.nombre.strip(), datos.username.strip(), datos.email.strip().lower()
    if not nombre:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Ingresá tu nombre.")
    if not PATRON_USERNAME.match(username):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "El usuario tiene que tener entre 3 y 50 caracteres: letras, números, punto, guion o guion bajo.",
        )
    if not PATRON_EMAIL.match(email):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "El mail no es válido.")
    validar_password_nueva(datos.password)
    if db.scalars(select(Usuario).where(Usuario.username == username)).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya hay una cuenta con ese usuario.")
    if db.scalars(select(Usuario).where(Usuario.email == email)).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya hay una cuenta con ese mail.")

    # Las cuentas nuevas son de alumno; el admin asigna los otros roles (HU-15)
    usuario = Usuario(
        nombre=nombre,
        username=username,
        email=email,
        password_hash=hashear_password(datos.password),
        rol=Rol.ALUMNO,
    )
    db.add(usuario)
    enviar_mail_verificacion(db, usuario)
    db.commit()
    return {"mensaje": f"Te mandamos un mail a {email} para verificar la cuenta."}


@router.post("/verificar-mail", response_model=MensajeOut)
def verificar_mail(datos: TokenIn, db: Session = Depends(get_db)):
    usuario = tokens_mail.usar(db, datos.token, TipoTokenMail.VERIFICACION)
    if usuario is None:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "El link no es válido o ya venció. Pedí uno nuevo desde la pantalla de login.",
        )
    usuario.email_verificado = True
    db.commit()
    return {"mensaje": "Listo, tu mail está verificado. Ya podés iniciar sesión."}


@router.post("/reenviar-verificacion", response_model=MensajeOut, status_code=status.HTTP_202_ACCEPTED)
def reenviar_verificacion(datos: EmailIn, db: Session = Depends(get_db)):
    usuario = db.scalars(select(Usuario).where(Usuario.email == datos.email.strip().lower())).first()
    # Mismo mensaje haya o no cuenta, para no revelar qué mails están registrados
    if usuario and not usuario.email_verificado:
        enviar_mail_verificacion(db, usuario)
        db.commit()
    return {"mensaje": MENSAJE_REENVIO}


@router.post("/recuperar-password", response_model=MensajeOut, status_code=status.HTTP_202_ACCEPTED)
def recuperar_password(datos: EmailIn, db: Session = Depends(get_db)):
    usuario = db.scalars(select(Usuario).where(Usuario.email == datos.email.strip().lower())).first()
    # Mismo mensaje haya o no cuenta, para no revelar qué mails están registrados (HU-16)
    if usuario:
        token = tokens_mail.crear(db, usuario, TipoTokenMail.RESTABLECER)
        mail.enviar(
            usuario.email,
            "Elegí una contraseña nueva para Proyecto Reserva",
            f"Hola {usuario.nombre}:\n\n"
            f"Para elegir una contraseña nueva entrá a este link (vence en 1 hora):\n"
            f"{FRONTEND_URL}/restablecer-password?token={token}\n\n"
            "Si no lo pediste, ignorá este mail: tu contraseña sigue siendo la misma.",
        )
        db.commit()
    return {"mensaje": MENSAJE_RECUPERAR}


@router.post("/restablecer-password", response_model=MensajeOut)
def restablecer_password(datos: RestablecerIn, db: Session = Depends(get_db)):
    # Primero las reglas, así una contraseña inválida no gasta el link
    validar_password_nueva(datos.password)
    usuario = tokens_mail.usar(db, datos.token, TipoTokenMail.RESTABLECER)
    if usuario is None:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "El link no es válido o ya venció. Pedí uno nuevo desde la pantalla de login.",
        )
    usuario.password_hash = hashear_password(datos.password)
    # Abrir el link prueba que el mail es suyo
    usuario.email_verificado = True
    # Se cierran todas las sesiones abiertas, por si alguien más tenía acceso
    db.execute(delete(Sesion).where(Sesion.usuario_id == usuario.id))
    db.commit()
    return {"mensaje": "Listo, tu contraseña cambió. Ya podés iniciar sesión con la nueva."}
