# Guion de la demo · Proyecto Reserva

Recorrido corto, de unos **5 minutos**. Dos docentes quieren la misma aula en el mismo horario. El sistema no deja que las reservas se pisen, y cuando la primera se cancela el aula vuelve a estar disponible. Cubre buscar (RF1), reservar y cancelar (RF2) y solapamientos (RF3).

Todas las fechas son relativas al día de la demo: "mañana" es el día siguiente a cuando se corrió el seed.

## Antes de empezar

1. **Recargar la base**, el mismo día de la demo, porque las reservas de prueba se cargan a partir de mañana:

   ```bash
   cd backend && source venv/bin/activate
   python -m app.db.seed
   ```

   Tiene que decir `Base cargada: 3 sedes, 20 espacios, 6 usuarios y 6 reservas a partir de mañana.`

2. **Levantar** el backend y el frontend, cada uno en su terminal:

   | Terminal | Comando | Dirección |
   |---|---|---|
   | 1 · backend | `uvicorn app.main:app --reload --port 8010` | http://localhost:8010/docs |
   | 2 · frontend | `npm run dev` | http://localhost:5173 |

3. **Abrir dos pestañas** en http://localhost:5173. Cada pestaña tiene su propia sesión:

   | Pestaña | Usuario | Contraseña |
   |---|---|---|
   | **A** | `docente` (Laura Gómez) | `Docente.2026` |
   | **B** | `docente2` (Carlos Ruiz) | `Docente2.2026` |

## Recorrido

### 1. Las dos docentes buscan el mismo horario · pestañas A y B

1. En **A** y en **B**, buscar **mañana de 10:00 a 12:00**, sede **Paseo Colón**. **Se ve:** en las dos aparece el **Aula 201**. No aparecen el Aula 101 ni el Laboratorio de Computación 1, porque ya están reservados en ese horario.
2. En las dos pestañas, tocar **Reservar** en el **Aula 201** y completar los datos: cátedra `Ingeniería de Software 2` y motivo **Parcial**. **Todavía no confirmar.**

### 2. Laura reserva primero · pestaña A

1. Tocar **Confirmar reserva**. **Se ve:** "Reserva confirmada ✓".

### 3. Carlos no puede reservar el mismo horario · pestaña B

1. Tocar **Confirmar reserva**. **Se ve:** "El espacio Aula 201 ya está reservado de 10:00 a 12:00. Elegí otro horario u otro espacio." No se crea nada.

> Para contar: dos reservas chocan si son del mismo espacio, el mismo día, las dos confirmadas, y `inicio_A < fin_B` y `inicio_B < fin_A`. Se controla en dos capas. La **búsqueda** ya no muestra lo ocupado: si Carlos buscara ahora, el Aula 201 no aparecería. Y **al guardar**, el backend vuelve a revisar y responde 409, porque la pantalla de Carlos estaba desactualizada. Revisar y guardar pasa de a un pedido por vez, con el bloqueo en la base de datos, así que funciona aunque los dos aprieten "Confirmar" en el mismo instante.

**Dejar la pestaña B así, sin tocar nada.**

### 4. Laura libera el aula · pestaña A

1. Ir a **Mis reservas**. **Se ve:** el Aula 201 de mañana, de 10:00 a 12:00, junto con las otras reservas de prueba.
2. Tocar **Cancelar** en esa reserva. **Se ve:** un diálogo para confirmar y, al confirmar, "Reserva cancelada".

### 5. Carlos vuelve a probar y puede reservar · pestaña B

1. Tocar otra vez **Confirmar reserva**. **Se ve:** "Reserva confirmada ✓". La reserva cancelada ya no cuenta para el solapamiento.
2. En **Mis reservas** de Carlos aparece el Aula 201 de mañana, de 10:00 a 12:00.

## Si algo falla

| Problema | Qué hacer |
|---|---|
| El login dice "No se pudo conectar con el servidor" | El backend no está levantado: revisar la terminal 1. |
| El Aula 101 aparece libre, o el Aula 201 no aparece | El seed se corrió otro día, o la base quedó con reservas de un ensayo. Correr `python -m app.db.seed`, volver a entrar y recargar la página. |
| Algo quedó en un estado raro | Correr `python -m app.db.seed`: recarga todo desde cero. Las sesiones se pierden, así que hay que volver a entrar. |
