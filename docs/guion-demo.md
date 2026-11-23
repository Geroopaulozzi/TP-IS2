# Guion de la demo · Proyecto Reserva

Recorrido para mostrarle el sistema al profesor en una sola computadora. Dura unos **15 minutos** y pasa por todos los requisitos: RF1 a RF3 y RNF1 a RNF3. Cada paso dice qué hacer y qué tiene que verse. Si algo no sale como dice acá, ver [Si algo falla](#si-algo-falla).

Todas las fechas son relativas al día de la demo: "mañana" es el día siguiente a cuando se corrió el seed.

## Antes de empezar (10 minutos antes)

1. **Recargar la base.** Las reservas de prueba se cargan a partir de mañana, así que el seed se corre el mismo día de la demo:

   ```bash
   cd backend && source venv/bin/activate
   python -m app.db.seed
   ```

   Tiene que decir `Base cargada: 3 sedes, 20 espacios, 6 usuarios y 6 reservas a partir de mañana.`

2. **Levantar todo**, cada uno en su terminal (ver el [README](../README.md#2-todas-las-veces-levantar)):

   | Terminal | Comando | Dirección |
   |---|---|---|
   | 1 · backend | `uvicorn app.main:app --reload --port 8010` | http://localhost:8010/docs |
   | 2 · frontend | `npm run dev` | http://localhost:5173 |
   | 3 · mails | `mailpit` | http://localhost:8025 |

3. **Abrir en el navegador:** la app (http://localhost:5173) y, en otra pestaña, Mailpit (http://localhost:8025). Cada pestaña tiene su propia sesión, así que se puede entrar con otro usuario en otra pestaña sin cerrar la del primero (también sirve una ventana de incógnito).

4. **Usuarios de prueba** (la contraseña es el usuario con mayúscula y `.2026`):

   | Usuario | Contraseña | Rol |
   |---|---|---|
   | `docente` | `Docente.2026` | Docente |
   | `docente2` | `Docente2.2026` | Docente |
   | `alumno` | `Alumno.2026` | Alumno |
   | `alumno2` | `Alumno2.2026` | Alumno |
   | `centro` | `Centro.2026` | Centro de estudiantes |
   | `admin` | `Admin.2026` | Administrador |

## Recorrido

### 1. Login y roles · RNF1 (2 min)

1. Abrir http://localhost:5173/buscar sin haber entrado. **Se ve:** la app manda al login, porque sin sesión no se puede usar nada.
2. Ingresar `docente` con una contraseña equivocada. **Se ve:** "Usuario o contraseña incorrectos". El mensaje no dice cuál de los dos falló.
3. Ingresar `docente` / `Docente.2026`. **Se ve:** la pantalla de búsqueda y, arriba, "Laura Gómez · Docente".

> Para contar: las contraseñas se guardan hasheadas, nunca en texto plano. Cada rol solo puede hacer lo suyo, y eso lo controla el backend: aunque se llame a la API directamente, responde 403.

### 2. Buscar aulas libres · RF1 (2 min)

1. Buscar **mañana, de 10:00 a 12:00**, sede **Paseo Colón**. **Se ve:**
   - **No aparecen** el Aula 101 ni el Laboratorio de Computación 1, que ya están reservados en ese horario.
   - **Sí aparece** el Aula 201. Tiene una reserva de 8:00 a 10:00, que termina justo cuando empieza la búsqueda: las reservas contiguas no se pisan.
   - Cada resultado muestra tipo, sede, capacidad y equipamiento.
2. Abrir "Más filtros", poner **capacidad mínima 50** y tildar **Proyector**. **Se ve:** quedan solo el Aula 201 y el Aula Magna. Con varios equipos tildados, solo aparecen los espacios que tienen todos.
3. Poner capacidad **1000**. **Se ve:** "No hay espacios libres para ese horario. Probá con otro horario o con menos filtros." Volver a la capacidad 50.

### 3. Reservar como docente · RF2 (2 min)

1. En el **Aula 201**, tocar **Reservar**. **Se ve:** la fecha y el horario ya cargados.
2. Tocar "Confirmar reserva" sin completar nada. **Se ve:** "Indicá la cátedra." e "Indicá el motivo.", y no se envía.
3. Cátedra: `Ingeniería de Software 2`. Motivo: **Parcial**, de la lista. Confirmar. **Se ve:** "Reserva confirmada ✓", con el resumen.
4. Tocar **Buscar otra aula**. **Se ve:** vuelve a la búsqueda con todos los filtros puestos. El Aula 201 ya no aparece libre.

### 4. Bloqueo de solapamientos · RF3 (2 min)

1. Buscar mañana de **12:00 a 14:00** en Paseo Colón. **Se ve:** el Aula 201 aparece, porque la reserva recién hecha termina a las 12.
2. Tocar **Reservar** en el Aula 201 y cambiar el horario a **11:00 a 13:00**. Completar cátedra y motivo, y confirmar. **Se ve:** "El espacio Aula 201 ya está reservado de 10:00 a 12:00. Elegí otro horario u otro espacio.", con los horarios marcados en rojo. No se crea nada.
3. Volver a **12:00 a 14:00** y confirmar. **Se ve:** se acepta, porque es contigua.

4. **Dos personas a la vez.** Abrir dos pestañas: en una entrar como `docente` y en la otra como `docente2` (Carlos Ruiz). En las dos, buscar **pasado mañana de 8:00 a 10:00** y tocar **Reservar** en el **Aula 101**. Completar cátedra y motivo en las dos, pero todavía sin confirmar. **Se ve:** a los dos el aula les aparece libre.
5. Confirmar en la pestaña de `docente`. **Se ve:** "Reserva confirmada".
6. Confirmar en la pestaña de `docente2`. **Se ve:** "El espacio Aula 101 ya está reservado de 08:00 a 10:00…". No se crea la segunda. Lo mismo con `alumno` y `alumno2` en una sala de estudio.

> Para contar: el control se hace en el backend, así que aunque se llame a la API directamente no se puede crear un solapamiento. Revisar y guardar pasa de a un pedido por vez y el bloqueo lo hace la base (transacción exclusiva), así que vale aunque los dos aprieten "Confirmar" en el mismo instante, y aunque el backend corra en varios procesos. Hay tests de todos los casos: mismo horario, se pisa al inicio, al final, una contiene a la otra, contiguas y otra aula, 10 pedidos simultáneos y pedidos desde procesos separados.

### 5. Mis reservas, modificar y cancelar (2 min)

1. Ir a **Mis reservas**. **Se ve:** las reservas futuras ordenadas por fecha y hora: las tres de prueba del docente (Aula 201 de 8 a 10, Aula 101 y Laboratorio de Computación 1) y las dos del Aula 201 recién hechas.
2. En la del Aula 201 de 12:00 a 14:00, tocar **Modificar** y correrla a **12:30 a 14:30**. **Se ve:** "Reserva modificada ✓". No choca consigo misma.
3. Tocar **Cancelar** en esa reserva. **Se ve:** primero un diálogo para confirmar, y al confirmar "Reserva cancelada". El espacio vuelve a quedar libre para la búsqueda.

### 6. Reservas periódicas (1 min)

1. En la búsqueda, **sacar los filtros** de capacidad y Proyector (la búsqueda los recuerda). Buscar mañana de **18:00 a 20:00** en Paseo Colón y reservar el **Aula 102**.
2. Tildar **Repetir todas las semanas**: la pantalla dice qué día, por ejemplo "todos los martes". En **Repetir hasta** poner una fecha unas 4 semanas después. Completar cátedra y motivo, y confirmar. **Se ve:** "N reservas confirmadas ✓, todos los martes de 18:00 a 20:00…".
3. En **Mis reservas**, esas fechas llevan la marca **Semanal**. Al cancelar una, el diálogo ofrece **cancelar toda la serie**.

> Para contar: es todo o nada. Si alguna semana choca con otra reserva, no se crea ninguna y el mensaje dice qué fechas chocan.

### 7. Lo que ve un alumno · RNF1 (1 min)

1. En la **ventana de incógnito**, entrar como `alumno` / `Alumno.2026`.
2. Buscar mañana de **10:00 a 12:00**. **Se ve:** solo salas de estudio y espacios de lectura, nunca aulas ni laboratorios. La **Sala de estudio grupal no aparece**, porque el centro de estudiantes la tiene reservada de 10:00 a 11:30.
3. Reservar la Sala de estudio B. **Se ve:** no pide cátedra, y el motivo se escribe libre.

### 8. Cuenta nueva, verificación del mail y roles (2 min)

1. Cerrar la sesión del alumno con **Salir**, en la ventana de incógnito, y tocar **Registrate**.
2. Escribir una contraseña débil, por ejemplo `hola`. **Se ve:** las reglas (8 caracteres, mayúscula, minúscula, número y carácter especial) se van tildando mientras se escribe. Completar con una que las cumpla y crear la cuenta.
3. Intentar entrar. **Se ve:** "Tenés que verificar tu mail antes de iniciar sesión".
4. En **Mailpit** (http://localhost:8025), abrir el mail y tocar el link. **Se ve:** "Listo, tu mail está verificado". Entrar: la cuenta nueva es de **alumno**.
5. En la ventana normal, cerrar la sesión del docente y entrar como `admin`. Ir a **Usuarios**, buscar la cuenta nueva y cambiarle el rol a **Docente**. **Se ve:** "… ahora es Docente." Al recargar la página en la ventana de incógnito, esa cuenta ya busca aulas y laboratorios.

> Si hay tiempo: "¿Olvidaste tu contraseña?" manda un mail con un link que vence en 1 hora. Al cambiar la contraseña se cierran todas las sesiones abiertas.

### 9. Búsqueda en menos de 2 segundos · RNF2 (1 min)

En una terminal del backend:

```bash
python -m app.db.rendimiento
```

**Se ve:** carga 200 espacios y 5.000 reservas en una base aparte, que no toca la de la demo. Muestra que la búsqueda tarda unos 20 ms y "Reservas" del admin, con las 5.000, unos 370 ms. El límite es 2 segundos.

### 10. Uso desde el celular · RNF3 (1 min)

En el navegador, abrir las herramientas de desarrollo (`F12`) y la vista de dispositivo móvil (`Ctrl+Shift+M`), con **360 px** de ancho. Mostrar la búsqueda y Mis reservas. **Se ve:**
- la navegación pasa a pestañas debajo de la barra;
- los filtros opcionales se pliegan en "Más filtros (n)";
- Mis reservas pasa de tabla a tarjetas;
- no hay scroll horizontal.

### 11. Cómo trabajamos (1 min, si lo preguntan)

- **Tests:** `pytest` en el backend y `npm test` en el frontend. Los dos fallan si la cobertura baja del 80%; hoy está en 100% de líneas en los dos.
- **GitHub Actions** corre los tests en cada push y en cada pull request.
- **Una rama por tarea**, con pull request revisado por otro integrante. Ver [CONTRIBUTING.md](../CONTRIBUTING.md).
- La planificación está en [planificacion.html](planificacion.html) y las historias, con sus criterios tildados, en [backlog.md](backlog.md).

## Si algo falla

| Problema | Qué hacer |
|---|---|
| El login dice "No se pudo conectar con el servidor" | El backend no está levantado: revisar la terminal 1. |
| En la búsqueda no aparece ningún espacio ocupado | El seed se corrió otro día. Correr `python -m app.db.seed` y recargar la página. |
| No llega el mail de verificación | Revisar que `mailpit` esté corriendo. Si no, el mail con el link está en la terminal del backend: copiarlo al navegador. |
| Algo quedó en un estado raro | Correr `python -m app.db.seed`: recarga todo desde cero. Las sesiones se pierden, así que hay que volver a entrar. |
| La cuenta nueva sigue viendo solo salas después del cambio de rol | Recargar la página: los permisos se leen al abrir la app. El backend ya los aplica en el momento. |
