# Modelo de datos · Proyecto Reserva

Diagrama entidad-relación de la base local (SQLite). GitHub lo dibuja solo. En VS Code se ve con la extensión *Markdown Preview Mermaid Support*.

Los modelos están en [`backend/app/models/`](../backend/app/models/), un archivo por tabla.

```mermaid
erDiagram
    SEDE ||--o{ ESPACIO : tiene
    ESPACIO }o--o{ EQUIPAMIENTO : "cuenta con"
    ESPACIO ||--o{ RESERVA : "se reserva en"
    USUARIO ||--o{ RESERVA : hace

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
    }
```

La relación entre espacio y equipamiento es muchos a muchos y se guarda en la tabla intermedia `espacio_equipamiento` (`espacio_id`, `equipamiento_id`).

## Decisiones

- **Tipos de espacio y roles como columnas `enum`**, no como tablas aparte. Son valores fijos que no cambian durante el uso, y así las consultas son más simples.
- **El equipamiento sí es una tabla**, porque un espacio puede tener varios equipos y la búsqueda filtra por los que tiene (HU-04: si elijo varios, tiene que tener todos).
- **La reserva guarda fecha, hora de inicio y hora de fin por separado.** Las reservas no cruzan la medianoche (horario de 8 a 23), así que alcanza con eso, y la búsqueda filtra por fecha.
- **Solapamiento** (HU-07): dos reservas confirmadas del mismo espacio y la misma fecha se solapan si `inicio_A < fin_B` y `inicio_B < fin_A`. Con esa comparación, las reservas contiguas no se pisan.
- **Cancelar no borra:** la reserva pasa a estado `cancelada` y deja de contar para los solapamientos y la búsqueda.
- **Índice en `reservas(espacio_id, fecha)`**, porque la búsqueda y el control de solapamientos consultan siempre por espacio y fecha (RNF2).
- **Reservas periódicas** (HU-12, prioridad *Podría*): no están en el modelo todavía. Si llegamos, se agrega un `serie_id` opcional en `reservas` para agrupar las de una misma serie.

## Datos de prueba

El script [`backend/app/db/seed.py`](../backend/app/db/seed.py) borra la base local y la carga con 3 sedes, 20 espacios de los cuatro tipos y su equipamiento. Ver el [README del backend](../backend/README.md) para correrlo. Los usuarios de prueba por rol se agregan con S2-02.
