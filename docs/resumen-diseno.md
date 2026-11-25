# Resumen de diseño · Proyecto Reserva

Qué fuimos decidiendo y por qué. Cuando se tome una decisión nueva, se agrega acá.

## General

- **Demo local, sin nube.** El objetivo es mostrar el sistema funcionando al profesor desde una computadora. No hay deploy ni servicios externos.
- **Backend y frontend separados.** El backend es una API REST y el frontend es una app web que la consume. Así se puede trabajar en paralelo, y la API se prueba sola desde http://localhost:8010/docs.
- **Puertos fijos:** el backend corre en el **8010** y el frontend en el **5173**.
- **Buenas prácticas sin sobredimensionar.** Rama por tarea, pull request revisado por otro integrante y tests para el código con lógica. Ver [CONTRIBUTING.md](../CONTRIBUTING.md).

## Backend

- **Python + FastAPI.** Genera sola la documentación interactiva de la API (`/docs`) y valida los datos de entrada con Pydantic.
- **SQLite** porque es un archivo local: no hay que instalar ni levantar un servidor de base de datos, y alcanza para una demo. Cada integrante tiene su propia `reserva.db` (no se sube al repo).
- **SQLAlchemy 2.0** como ORM, con el estilo `Mapped[...]` (tipado). La ubicación de la base sale de la variable de entorno `DATABASE_URL` (por defecto, `reserva.db` en `backend/`).
- **Sin migraciones (Alembic).** Las tablas se crean al levantar la app con `create_all`, y si cambian se recrean con el script de datos de prueba. Para una demo local alcanza, y nos ahorra una herramienta más.
- **Datos de prueba en un script** (`python -m app.db.seed`) que recrea la base desde cero, así todos tenemos los mismos datos y la demo es reproducible.

## Login y permisos

- **Token de sesión guardado en la base, no JWT.** Al iniciar sesión se crea una fila en `sesiones` con un token al azar que vence a las 8 horas. Cerrar sesión borra la fila, así el token deja de servir en el momento (HU-01). Con JWT habría que esperar a que venza o armar una lista negra. Y no suma dependencias.
- **Contraseñas con PBKDF2-SHA256** (600.000 iteraciones y sal al azar por usuario), de la biblioteca estándar de Python. Es un algoritmo recomendado para guardar contraseñas y no hay que instalar nada.
- **Reglas de contraseña:** al menos 8 caracteres, mayúscula, minúscula, número y carácter especial (HU-14). Se aplican solo a contraseñas nuevas (registro y restablecer) y, si falta algo, se informan todas las reglas juntas. Las contraseñas de los usuarios de prueba también las cumplen.
- **Registro abierto, como alumno (HU-15).** Cualquiera puede crear una cuenta, pero queda como alumno, que es el rol con menos permisos. El admin asigna docente o centro de estudiantes desde `/usuarios`. Así nadie se da permisos de docente solo.
- **Verificación del mail obligatoria.** Hasta abrir el link del mail no se puede iniciar sesión. El link vence a las 24 horas y sirve una vez.
- **Links de un solo uso guardados como hash** (tabla `tokens_mail`). Como con las contraseñas, quien lea la base no puede usar los links. Sirven para verificar el mail y para restablecer la contraseña.
- **Mails en local con Mailpit, o en la consola.** No se mandan mails reales. Mailpit los atrapa y los muestra en http://localhost:8025, que queda bien para la demo. Si no está instalado, el backend escribe el mail en la consola, así nadie del equipo queda trabado.
- **Recuperar la contraseña (HU-16).** El link vence en 1 hora. Pedirlo responde lo mismo haya o no una cuenta con ese mail. Al cambiarla se cierran todas las sesiones abiertas, y el mail queda verificado, porque abrir el link prueba que es suyo. Si la contraseña nueva no cumple las reglas, el link no se gasta.
- **Login con usuario o mail.** El username no puede tener `@`, así nunca se confunde con un mail.
- **Al cambiar de usuario no queda nada del anterior.** La app se usa en computadoras compartidas (laboratorios, el centro de estudiantes). Al salir, o si la sesión vence, se borra la última búsqueda y el próximo login, sea el mismo usuario u otro, arranca en su pantalla de inicio. Antes volvía a la pantalla que había quedado abierta: al tocar "Salir", la ruta protegida veía la sesión cerrada antes de ir al login y guardaba esa pantalla como destino. Volver a la pantalla pedida queda solo para cuando se abre un link sin haber entrado. Además, las pantallas se arman de nuevo si cambia el usuario (`key` con su id), "atrás" no vuelve a la pantalla del que salió, y las llamadas a la API van con `cache: 'no-store'`, así el navegador nunca reusa una respuesta de otro usuario.
- **Las sesiones vencidas se borran al iniciar sesión**, así la tabla `sesiones` no crece para siempre.
- **Mensaje de error genérico.** Si falla el login, la API responde "Usuario o contraseña incorrectos" sin decir cuál falló, y tarda lo mismo exista o no el usuario.
- **401 y 403.** Sin sesión válida, 401. Con sesión pero sin el rol necesario, 403. Se resuelven con dependencias de FastAPI (`get_usuario_actual` y `requiere_rol`) que se agregan a cada endpoint.
- **Los permisos de cada rol están en un solo lugar** (`app/services/permisos.py`). El login y `/auth/me` los devuelven, así el frontend no repite las reglas y solo muestra las opciones que el rol puede usar. Además de los tipos reservables, el backend manda `requiere_catedra`, así la pantalla de reserva tampoco pregunta por el rol.

## Modelo de datos

El diagrama está en [modelo-datos.md](modelo-datos.md).

- **Cinco entidades:** sede, espacio, equipamiento, usuario y reserva. Además están las tablas `sesiones` y `tokens_mail` del login, que no son parte del dominio.
- **Tipo de espacio, rol y estado de reserva son `enum`** (columnas con valores fijos) y no tablas aparte, porque no cambian durante el uso y así las consultas son más simples.
- **El equipamiento sí es una tabla**, con relación muchos a muchos (`espacio_equipamiento`), porque un espacio puede tener varios equipos y la búsqueda filtra por "tiene todos estos" (HU-04).
- **La reserva guarda `fecha`, `hora_inicio` y `hora_fin` por separado.** Las reservas no cruzan la medianoche (horario de 8 a 23), y la búsqueda filtra por fecha.
- **Cancelar no borra:** la reserva pasa a `estado = cancelada` y deja de contar para la búsqueda y los solapamientos. Las consultas tienen que filtrar por `estado = confirmada`.
- **`catedra` es opcional en la base**, porque solo la completan los docentes (RF2). En la solicitud del docente es obligatoria (HU-06).
- **Validaciones en la base:** capacidad mayor a 0, `hora_fin` posterior a `hora_inicio`, username único y nombre de espacio único dentro de su sede. Igual se validan también en la API para dar mensajes claros.
- **Índice en `reservas(espacio_id, fecha)`**, porque la búsqueda y el control de solapamientos consultan siempre por espacio y fecha (RNF2).
- **Reservas periódicas** (HU-12): cada semana es una reserva común, y las de una misma serie comparten un `serie_id` (texto al azar). Así la búsqueda, los solapamientos, modificar y cancelar una fecha funcionan igual que con las sueltas, sin casos especiales.

### Regla de solapamiento

Dos reservas confirmadas del mismo espacio y la misma fecha se solapan si:

```
inicio_A < fin_B  y  inicio_B < fin_A
```

Con esta comparación estricta, una reserva de 8 a 10 y otra de 10 a 12 no se solapan. La lógica va en `backend/app/services/` (S3-02) y la usa también la búsqueda (S2-03).

## Reservas

- **Crear una reserva (HU-06) valida todo en el backend:** el rol puede reservar ese tipo de espacio (403), la franja es válida y futura (422), y para el docente la cátedra es obligatoria y el motivo sale de la lista (422).
- **Revisar choques y guardar pasa de a un pedido por vez, y el bloqueo lo hace la base** (`escritura_exclusiva` en `app/db/database.py`). Sin bloqueo, dos pedidos simultáneos para el mismo horario pasaban los dos el control y se creaban los dos: con 10 pedidos a la vez llegaron a crearse 4 reservas iguales (lo detectó `test_concurrencia.py`). Al principio se resolvió con un candado en memoria (`threading.Lock`), que solo sirve si el backend corre en un proceso. Se pasó a la base porque es lo único que comparten todos los procesos, así funciona también con `uvicorn --workers` o varios servidores:
  - **SQLite:** la transacción arranca con `BEGIN IMMEDIATE`, que toma el permiso de escritura antes de revisar choques. Otro pedido que quiera escribir espera (hasta `ESPERA_ESCRITURA_SEGUNDOS`) y, cuando entra, ya ve la reserva nueva y responde 409. Para poder pedir `BEGIN IMMEDIATE`, el `BEGIN` lo manda SQLAlchemy y no el driver (receta de la documentación de SQLAlchemy).
  - **PostgreSQL / MySQL, si se migra:** la misma función hace `SELECT … FOR UPDATE` sobre la fila del espacio, así solo esperan los pedidos para ese espacio. SQLite ignora `FOR UPDATE`, por eso el mismo código sirve para las dos.
  - **Si la base sigue ocupada después de esperar**, la API responde 503 "Hay muchos pedidos a la vez…" en lugar de un error 500.
  - Lo prueban `test_concurrencia.py` con hilos y con **procesos separados** (`multiprocessing`), más el bloqueo entre dos conexiones y el 503.
- **Si se solapa, responde 409** con el horario que choca y no crea nada (HU-07). Usa la misma `se_solapan()` de la búsqueda, así la regla queda en un solo lugar.
- **El motivo se guarda como texto**, no como enum, para que alumnos y centro de estudiantes puedan escribir el suyo; la lista de cuatro opciones (clase especial, parcial, recuperatorio, otro) es la del docente (HU-06).
- **El motivo y la cátedra se validan en la API, no solo en la pantalla.** La pantalla usa `permisos.requiere_catedra` para mostrar el campo de cátedra y la lista de motivos.
- **El admin asigna los roles desde la pantalla "Usuarios"** (S4-08). El rol se guarda apenas se elige, sin botón aparte, porque es un cambio que se puede volver atrás. El admin no puede cambiar su propio rol, para no quedarse sin acceso a la pantalla. El link solo aparece con el permiso `gestiona_usuarios`.
- **Reservas periódicas: el día sale de la fecha elegida.** Si se elige el martes 3/11 y se tilda "Repetir todas las semanas", se reservan todos los martes hasta la fecha de fin. Solo docentes, y hasta 26 semanas, para que no se bloqueen aulas por años. **Todo o nada**: si alguna semana choca no se crea ninguna y el mensaje dice qué fechas chocan, así el docente no queda con una serie con huecos sin darse cuenta. Se puede cancelar una fecha sola o toda la serie; las fechas que ya pasaron quedan como historial.
- **Modificar (HU-11) cambia fecha, horario y motivo, pero no el espacio.** Para otro espacio se cancela y se hace una reserva nueva, que es lo que haría cualquiera desde la búsqueda. Se revalida el solapamiento excluyendo la propia reserva (`reserva_solapada(..., excluir_id=...)`), así moverla 30 minutos dentro de su horario no choca consigo misma. Las reglas de cátedra y motivo son las del **dueño** de la reserva: si el admin modifica la de un docente, la cátedra sigue siendo obligatoria (la API lo indica con `requiere_catedra` en cada reserva).
- **Nueva reserva y modificar comparten el formulario** (`components/FormularioReserva.jsx`), con la misma validación, así las reglas no se separan.
- **Los espacios se llaman tipo + número** ("Aula 101", "Laboratorio 301", "Sala de estudio 2"), sin letras ni descripciones, y el nombre no se repite entre sedes, así en una búsqueda de todas las sedes no hay dos iguales. Aulas y laboratorios usan tres cifras, con la primera según la sede; las salas se numeran 1, 2, 3. Única excepción: el Aula Magna.
- **El admin crea y modifica espacios, pero no los borra** (`/espacios`, permiso `gestiona_espacios`). Borrar un espacio rompería el historial de sus reservas, así que no hay `DELETE` (la API responde 405). Modificar no toca las reservas que ya tiene. El nombre no se puede repetir dentro de una sede (409), igual que la restricción `UniqueConstraint(sede_id, nombre)` del modelo.
- **El administrador no reserva** (`TIPOS_RESERVABLES[ADMIN]` vacío, permiso `hace_reservas`). Su rol es gestionar: ve, cancela y modifica las reservas de todos y asigna roles. Así no compite por los espacios con quienes los usan. La API responde 403 si intenta reservar, y en la pantalla no tiene "Buscar aulas": entra directo a **Reservas** (la misma pantalla que "Mis reservas", con las de todos). Si abre `/buscar` o `/reservar/...` a mano, `SoloConPermiso` lo manda a su pantalla de inicio (`pantallaInicio` en `services/roles.js`). El permiso sale de la tabla: si mañana otro rol no reserva, alcanza con dejarle la lista vacía.
- **Cancelar (HU-10) es `POST /reservas/{id}/cancelar`, no `DELETE`**, porque la reserva no se borra: pasa a `cancelada`, queda el historial y deja de contar para la búsqueda y los solapamientos. Se puede cancelar la propia, o cualquiera si es admin (`permisos.puede_gestionar_reserva`, que va a usar también modificar). Solo reservas que todavía no empezaron.
- **Confirmar antes de cancelar**, con un diálogo propio (`components/Confirmar.jsx`) en vez del `confirm()` del navegador, que no se puede adaptar al celular. El foco arranca en "No, volver", así un Enter apurado no cancela, y Escape cierra.
- **No se puede reservar sin sesión** (401): el endpoint se suma a los protegidos del test de punta a punta.
- **Mis reservas (HU-09):** `GET /reservas` devuelve las reservas **futuras y confirmadas** del usuario, ordenadas por fecha y hora; el administrador ve las de todos. Se filtra con `disponibilidad.ahora()`, así los tests fijan la hora. La pantalla muestra una tabla en PC y una tarjeta por reserva en el celular, y el admin además ve quién reservó. Sin reservas, muestra un mensaje y un botón para buscar. Cancelar y modificar quedan para el Sprint 4 (HU-10, HU-11).

## Búsqueda

- **La búsqueda filtra en la base, con una sola consulta**, sin traer todo a Python. Las reservas que se pisan se descartan con un `NOT EXISTS` y el equipamiento con "tiene todos los pedidos" (`GROUP BY` + `HAVING`). Así escala con muchas reservas (RNF2, S2-07).
- **La regla de solapamiento está en un solo lugar** (`services/disponibilidad.py`): `se_solapan()` para Python y `reserva_que_solapa()` para SQL, con la misma comparación estricta. La búsqueda la usa ahora y la creación de reservas la va a usar en S3-02.
- **Cada rol ve solo lo que puede reservar** (propuesta del wireframe, HU-02). Un alumno busca y le aparecen salas de estudio y espacios de lectura, nunca aulas.
- **Resultados de menor a mayor capacidad**, así primero aparece el espacio más chico que alcanza y no se ocupa un aula grande sin necesidad.
- **Todos los errores vienen como texto** en `detail` (por ejemplo "La fecha y el horario ya pasaron."), así la pantalla los muestra tal cual. Eso incluye los datos mal formados que valida FastAPI, como una capacidad que no es número o un campo que falta: un manejador (`app/core/errores.py`) convierte su lista técnica en inglés en una frase ("La capacidad mínima tiene que ser 1 o más."). Así nunca aparece un "Error 422" suelto.
- **La hora actual sale de `disponibilidad.ahora()`**, para que los tests la puedan fijar y no dependan del día en que se corren.

### Rendimiento (RNF2)

- **Se mide con 200 espacios y 5.000 reservas**, sin solapamientos y en horarios válidos, como en el uso real. Los datos se generan con una semilla fija, así todos medimos sobre lo mismo. Con ese volumen, la búsqueda más lenta tarda unos 25 ms. Con 1.000 espacios y 50.000 reservas, unos 40 ms.
- **Prueba final (S4-05), con todo el sistema terminado:** la búsqueda sigue en unos 20 ms y "Mis reservas" del admin, con las 5.000 reservas, en unos 370 ms en el peor caso. Las dos quedan en el script y en los tests.
- **No hizo falta agregar índices.** El índice `reservas(espacio_id, fecha)` que ya estaba en el modelo es el que usa la consulta para descartar los espacios ocupados. Hay un test que revisa el plan de la consulta (`EXPLAIN QUERY PLAN`) y falla si deja de usarlo.
- **La medición se hace a través de la API**, con login y HTTP incluidos, y no solo de la consulta, porque lo que importa es lo que espera el usuario.
- **Las reservas de prueba se cargan a partir de mañana**, en una función aparte del seed (`cargar_reservas_demo`), porque sus fechas dependen del día. Los tests no las usan, así no dependen de la fecha en que se corren.

## Frontend

- **React + Vite.** React es lo más usado para armar pantallas con componentes reutilizables y tiene mucha documentación. Vite levanta el proyecto en segundos y recarga al instante.
- **JavaScript, no TypeScript.** Es más simple para un equipo con distintos niveles, y como se evalúa la demo y no el código, el tipado aporta poco.
- **CSS común con variables, sin framework de diseño.** No hay nada nuevo que aprender. Lo responsive (RNF3) se resuelve con estilos pensados primero para celular (*mobile first*) y `@media` para pantallas grandes. Colores, escala de espacios, sombras y transiciones son variables en `styles.css`.
- **Dos dependencias chicas para el aspecto (S4-09):** íconos con `lucide-react` y la fuente Inter con `@fontsource-variable/inter`. Las dos vienen con npm y **funcionan sin internet**, que importa para la demo. Un framework de diseño (Material UI, Tailwind) se descartó: cambiaba todo el CSS, había que aprenderlo y se perdía el control fino de lo responsive.
- **Celular como una app:** en el celular la navegación son pestañas fijas abajo, con ícono, donde llega el pulgar. En la PC, la barra de arriba. Los resultados llevan el ícono y el color de su tipo de espacio, "Mis reservas" es una agenda agrupada por día, y la búsqueda tiene atajos de fecha ("Mañana") y de franja ("Por la tarde").
- **Notificaciones flotantes** (`context/AvisosContext.jsx`) para los resultados de una acción (reserva cancelada, rol cambiado): aparecen abajo y se van solas a los 5 segundos. Los errores de un formulario siguen junto al formulario, porque ahí es donde hay que corregir.
- **Esqueletos de carga y estados vacíos** en vez de "Cargando…" o una línea de texto: la app se siente más rápida y siempre ofrece qué hacer ("Quitar filtros", "Buscar aulas").
- **Sin animaciones si el sistema lo pide** (`prefers-reduced-motion`), y los avisos y estados mantienen `role="status"` o `role="alert"` para los lectores de pantalla.
- **React Router** para pasar de una pantalla a otra (login, búsqueda, reservas) sin recargar la página.
- **Proxy de Vite en lugar de CORS.** El frontend llama a `/api/...` y Vite lo reenvía al backend en el 8010. Para el navegador es todo el mismo sitio, así que el backend no necesita configurar CORS.
- **Un solo cliente de API** (`src/services/api.js`). Así el manejo de errores y el token de la sesión se resuelven en un solo lugar.
- **Token en `sessionStorage`, uno por pestaña.** La sesión sigue al recargar la página, pero cada pestaña tiene la suya: se puede tener un usuario distinto en cada pestaña (lo usa la demo de dos personas reservando a la vez) y al cerrar la pestaña se cierra la sesión, que conviene en computadoras compartidas. Antes iba en `localStorage`, que comparten todas las pestañas: entrar con otro usuario en una pestaña cambiaba el usuario de las demás. El cliente de la API lo manda en cada llamada y, si el backend responde 401 (sesión vencida o cerrada), lo borra y la app vuelve al login.
- **Sesión en un contexto de React** (`SesionContext`), así cualquier pantalla sabe quién está logueado y qué puede hacer sin pasar datos de pantalla en pantalla. Las rutas que necesitan sesión van dentro de `RutaProtegida`, que manda al login y después vuelve a la pantalla que se quería abrir.
- **Las pantallas preguntan por permisos, no por roles** (`permisos.tipos_reservables`, etc., que manda el backend). Las reglas de qué puede hacer cada rol quedan en un solo lugar.
- **Reglas de contraseña repetidas en el frontend**, solo para tildarlas mientras se escribe. Quien decide es el backend. Para que no se separen, los tests de las dos listas usan los mismos casos.
- **La búsqueda vive en la URL** (`/buscar?fecha=...&hora_inicio=...`). Al volver de una reserva, recargar o compartir el link, se ven los mismos resultados.
- **Se recuerda la última búsqueda** (en `sessionStorage`). Al volver de una reserva o tocar "Buscar aulas" en la barra, vuelve con todos sus filtros. Si su fecha ya pasó, se conservan los filtros y se pide una fecha nueva. Se borra al cerrar sesión, para que la siguiente persona que use la compu no la vea.
- **Los filtros opcionales nunca rompen la búsqueda.** Si se dejan vacíos, se busca sin ellos. La capacidad se valida antes de buscar (un número mayor a 0). Los filtros inválidos que lleguen en la URL (editada a mano o vieja) se descartan.
- **Los horarios se eligen de una lista** de 8:00 a 23:00 cada 30 minutos, como dice el wireframe, así no se pueden cargar horarios inválidos. La fecha, la hora de fin y lo que ya pasó se validan antes de buscar y se marca el campo con el error. El backend vuelve a validar todo.
- **En el celular los filtros opcionales se pliegan** en "Más filtros (n)", con la cantidad de filtros activos. En PC están siempre a la vista.
- **Sin pantalla de inicio.** Como en el wireframe, al entrar se va directo a la búsqueda. Si el backend no está levantado, el login lo avisa ("No se pudo conectar con el servidor").

## Organización del código

- **Las rutas solo reciben, validan y responden.** En el backend, las reglas de las reservas (rol, cátedra, choques, semanas) están en `api/reglas_reserva.py`, y "buscar por id o 404" en `api/cargas.py`. La lógica sin nada de HTTP va en `services/`: búsqueda y solapamiento, permisos, cuentas y mails. Así cada regla está en un solo lugar y las rutas se leen de arriba a abajo.
- **En el frontend, las pantallas arman piezas.** Lo que se repite entre pantallas es un componente (`Campo`, `Aviso`, `FormularioReserva`, `ResumenReserva`…), y la lógica sin pantalla va en `services/`: formato de fechas, validación de la franja, filtros de la búsqueda. Si algo se copia en una segunda pantalla, es momento de sacarlo a uno de los dos.
- **Sin números mágicos.** Los valores con significado tienen nombre y están en un solo lugar: horario y bloque (`HORA_APERTURA`, `HORA_CIERRE`, `MINUTOS_BLOQUE`), largos de los campos (`LARGO_MOTIVO`, `LARGO_MAX_USERNAME`…), mínimo de la contraseña, duración de las sesiones y de los links, y los códigos HTTP que trata el frontend (`HTTP.CONFLICTO`…). Los mensajes se arman a partir de esas constantes, así que si una cambia, el texto cambia con ella: por ejemplo, el mail dice cuánto dura el link según la duración real. Las reglas que existen en los dos lados (horario y contraseña) tienen un comentario que apunta a la otra copia.
- **Los tests también comparten lo común:** login por rol, hora fija y datos de prueba están en `conftest.py` (backend) y `helpers.jsx` (frontend).

## Tests

- **Backend: pytest**, con una base en memoria que se crea vacía en cada test, para no tocar la `reserva.db` de nadie.
- **Frontend: Vitest**, que se integra con Vite. El backend se simula, así que los tests no necesitan nada levantado.
- **Todo lo que se agrega lleva tests.** La lógica importante (búsqueda, solapamientos, permisos) está en el backend y se testea ahí. En el frontend se testean el cliente de la API y las pantallas, con **Testing Library** sobre un navegador simulado (jsdom).
- **Tests de punta a punta en el backend** (S2-08): escenarios que encadenan varios endpoints como lo haría un usuario. Prueban que las piezas funcionan juntas: por ejemplo, que un cambio de rol se note en la sesión que ya estaba abierta. Un test recorre todos los endpoints de la app y falla si alguno nuevo no pide sesión sin estar en la lista de públicos.
- **Revisión de pantallas con Playwright** (S4-04, `npm run e2e`): recorre todas las pantallas en un navegador real a 360 y 1280 px, con el backend y el frontend levantados. Revisa que no haya scroll horizontal y que los botones se puedan tocar, y saca capturas para mirarlas. Es aparte de `npm test` porque necesita los servidores. Encontró cinco detalles que los tests no ven: un checkbox con estilo de campo de texto, las pestañas del celular cortas, espacio doble entre tarjetas, los botones de la tabla apilados y horas con formato distinto ("08:00" y "8:00").
- **Cobertura mínima de 80%**, en backend y en frontend. Se mide en cada corrida con **pytest-cov** y con la cobertura de **Vitest**, y los tests fallan si no se llega. Es local y gratis: no necesita cuentas ni servicios.
- **GitHub Actions** corre los tests y la cobertura en cada push a `main` y en cada pull request, así se ve en el PR si cumple antes de mergear. No es parte de la app (la app sigue siendo 100% local): es una herramienta del equipo.
- **Codecov, por ahora no.** Muestra la cobertura en una página y la comenta en cada PR, pero el repo es privado: hay que crear una cuenta, conectar GitHub y cargar un token, y el plan gratis tiene límites para repos privados. Lo que necesitamos (medir y exigir el 80%) ya lo hacen pytest-cov, Vitest y Actions. Si más adelante queremos el reporte en los PR, se agrega como un paso más del workflow.

## Reglas de negocio

Están en las reglas generales del [backlog](backlog.md): tipos de espacio, horario de 8 a 23 en bloques de 30 minutos, qué cuenta como solapamiento y qué puede reservar cada rol. Algunas están marcadas como *propuesta* hasta confirmarlas en la planning del Sprint 2.
