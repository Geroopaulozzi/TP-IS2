# Modelo de datos · Proyecto Reserva

Diagrama entidad-relación de la base local (SQLite). GitHub lo dibuja solo. En VS Code se ve con la extensión *Markdown Preview Mermaid Support*.

Los modelos están en [`backend/app/models/`](../backend/app/models/), un archivo por tabla.

```mermaid
erDiagram
    SEDE ||--o{ ESPACIO : tiene
    ESPACIO }o--o{ EQUIPAMIENTO : "cuenta con"
    ESPACIO ||--o{ RESERVA : "se reserva en"
    USUARIO ||--o{ RESERVA : hace
    USUARIO ||--o{ SESION : inicia
    USUARIO ||--o{ TOKEN_MAIL : recibe

    SEDE {
        int id PK
        string nombre UK
    }
    ESPACIO {
        int id PK
        string nombre "único dentro de la sede"
        enum tipo "aula | laboratorio | sala_estudio | espacio_lectura"
        int capacidad "mayor a 0"
        int sede_id FK
    }
    EQUIPAMIENTO {
        int id PK
        string nombre UK "Proyector, PCs"
    }
    USUARIO {
        int id PK
        string username UK
        string nombre
        string email UK "en minúsculas"
        bool email_verificado
        string password_hash
        enum rol "docente | alumno | centro_estudiantes | admin"
    }
    RESERVA {
        int id PK
        int espacio_id FK
        int usuario_id FK
        date fecha
        time hora_inicio
        time hora_fin "mayor a hora_inicio"
        string motivo
        string catedra "solo docentes, opcional"
        enum estado "confirmada | cancelada"
        string serie_id "opcional: agrupa las reservas periódicas"
    }
    SESION {
        string token PK "al azar"
        int usuario_id FK
        datetime expira_en "8 horas después del login"
    }
    TOKEN_MAIL {
        int id PK
        string token_hash UK "hash del token del link"
        int usuario_id FK
        enum tipo "verificacion | restablecer"
        datetime expira_en
        bool usado
    }
```

La relación entre espacio y equipamiento es muchos a muchos y se guarda en la tabla intermedia `espacio_equipamiento` (`espacio_id`, `equipamiento_id`).

`SESION` y `TOKEN_MAIL` no son parte del dominio. `SESION` guarda las sesiones iniciadas para el login, y cerrar sesión borra la fila. `TOKEN_MAIL` guarda los links de un solo uso que se mandan por mail (verificar la cuenta y restablecer la contraseña).

## Decisiones

Por qué está armado así (enums, equipamiento, cancelación, índices, regla de solapamiento): ver [resumen-diseno.md](resumen-diseno.md#modelo-de-datos).

## Datos de prueba

El script [`backend/app/db/seed.py`](../backend/app/db/seed.py) borra la base local y la carga con 3 sedes, 20 espacios de los cuatro tipos con su equipamiento y un usuario por rol. Ver el [README del backend](../backend/README.md) para correrlo y para las credenciales.
