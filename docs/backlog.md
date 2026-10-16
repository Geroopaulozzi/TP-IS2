# Backlog · Proyecto Reserva

Historias de usuario con sus criterios de aceptación. Una historia está terminada cuando cumple todos sus criterios y la [definición de terminado](planificacion.html#dod).

- **Prioridad:** *Debe* = obligatorio para la entrega · *Debería* = importante, se hace si llegamos · *Podría* = lo primero que se recorta.
- **ID de tarea:** el que figura en [`planificacion.html`](planificacion.html), que es donde está el responsable.
- Las reglas marcadas como **(propuesta)** son decisiones nuestras que no salen del enunciado. Se confirman en la planning del Sprint 2.

## Reglas generales

Valen para todas las historias.

- **Tipos de espacio:** aula, laboratorio, sala de estudio y espacio de lectura.
- **Horario (propuesta):** se reserva entre las 8:00 y las 23:00, en múltiplos de 30 minutos. La hora de fin tiene que ser posterior a la de inicio.
- **Fechas:** no se puede reservar ni buscar en fechas u horarios que ya pasaron.
- **Solapamiento:** dos reservas de la misma aula se solapan si sus horarios se pisan aunque sea un minuto. Las reservas contiguas (una termina a las 10:00 y otra empieza a las 10:00) **no** se solapan.
- **Roles y permisos (propuesta):**

  | Rol | Puede reservar | Extra |
  |---|---|---|
  | Docente | Aulas y laboratorios | Reservas periódicas |
  | Alumno | Salas de estudio y espacios de lectura | — |
  | Centro de estudiantes | Salas de estudio y espacios de lectura | — |
  | Administrador | Cualquier espacio | Ve y cancela todas las reservas |

---

## Sprint 2 · Búsqueda y acceso

### HU-01 · Iniciar sesión
**Tarea:** S2-01 · **Requisito:** RNF1 · **Prioridad:** Debe

> Como usuario, quiero iniciar sesión con usuario y contraseña para acceder al sistema.

- [ ] Con usuario y contraseña correctos, entro al sistema y veo la pantalla de búsqueda.
- [ ] Con datos incorrectos, veo un mensaje genérico ("Usuario o contraseña incorrectos") que no dice cuál de los dos falló.
- [ ] Las contraseñas se guardan hasheadas, nunca en texto plano.
- [ ] Si no inicié sesión, cualquier pantalla o endpoint protegido me manda al login (la API responde 401).
- [ ] Puedo cerrar sesión, y después de eso no puedo volver a entrar sin loguearme.

### HU-02 · Acceso según el rol
**Tarea:** S2-02 · **Requisito:** RNF1 · **Prioridad:** Debe

> Como sistema, quiero que cada usuario solo pueda hacer lo que su rol le permite.

- [ ] Cada usuario tiene exactamente un rol: docente, alumno, centro de estudiantes o administrador.
- [ ] Si un usuario intenta una acción que su rol no permite, la API responde 403 y la pantalla muestra un mensaje claro.
- [ ] La interfaz no muestra opciones que el rol no puede usar.
- [ ] Los datos de prueba incluyen al menos un usuario por rol, con credenciales anotadas en el README para la demo.

### HU-03 · Buscar aulas libres por fecha y horario
**Tarea:** S2-03 · **Requisito:** RF1 · **Prioridad:** Debe

> Como usuario, quiero buscar aulas por fecha y franja horaria para ver cuáles están libres.

- [ ] Ingreso una fecha, una hora de inicio y una hora de fin, y veo los espacios que no tienen reservas que se solapen con ese horario.
- [ ] Un espacio con una reserva contigua (que termina justo cuando empieza mi franja) sí aparece como libre.
- [ ] Cada resultado muestra nombre, tipo, sede, capacidad y equipamiento.
- [ ] Si falta un dato, el horario no es válido o la fecha ya pasó, veo un mensaje de error y no se hace la búsqueda.
- [ ] Si no hay espacios libres, veo un mensaje que lo dice (no una lista vacía sin explicación).

### HU-04 · Filtrar la búsqueda
**Tarea:** S2-04 · **Requisito:** RF1 · **Prioridad:** Debe

> Como usuario, quiero filtrar por capacidad mínima, sede y equipamiento para encontrar un espacio que me sirva.

- [ ] Puedo filtrar por capacidad mínima: solo aparecen espacios con capacidad mayor o igual a la indicada.
- [ ] Puedo filtrar por sede.
- [ ] Puedo filtrar por equipamiento (proyector, PCs). Si elijo varios, solo aparecen los espacios que tienen **todos**.
- [ ] Los filtros son opcionales y se pueden combinar entre sí y con la fecha y el horario.

### HU-05 · Búsqueda rápida
**Tarea:** S2-07 · **Requisito:** RNF2 · **Prioridad:** Debe

> Como usuario, quiero que la búsqueda responda en menos de 2 segundos.

- [ ] Con la base local cargada con un volumen realista (como mínimo 200 espacios y 5.000 reservas), la búsqueda con todos los filtros responde en menos de 2 segundos.
- [ ] La medición queda en un script o test que cualquiera puede volver a correr.

### HU-14 · Reglas de contraseña
**Tarea:** S2-09 · **Requisito:** RNF1 · **Prioridad:** Debería

> Como usuario, quiero que el sistema me exija una contraseña segura para que mi cuenta sea difícil de adivinar.

- [ ] Toda contraseña nueva (al registrarse o al restablecerla) tiene al menos 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial.
- [ ] Si no cumple, veo todas las reglas que faltan juntas, no de a una.
- [ ] Los usuarios de prueba de la demo también cumplen las reglas.

### HU-15 · Registrarse y verificar el mail
**Tarea:** S2-10 · S2-12 · **Requisito:** RNF1 · **Prioridad:** Debería

> Como persona nueva, quiero crear mi cuenta con mi mail y confirmarlo para empezar a usar el sistema.

- [ ] Me registro con nombre, usuario, mail y contraseña. Usuario y mail no pueden estar repetidos.
- [ ] Al registrarme me llega un mail con un link para verificar la cuenta. El link vence a las 24 horas y sirve una sola vez.
- [ ] Hasta que verifico el mail no puedo iniciar sesión, y el mensaje me lo explica.
- [ ] Puedo pedir que me reenvíen el mail de verificación.
- [ ] Las cuentas nuevas son de alumno. El rol docente o centro de estudiantes lo asigna el administrador.
- [ ] Puedo iniciar sesión con mi usuario o con mi mail.

### HU-16 · Recuperar la contraseña
**Tarea:** S2-11 · S2-12 · **Requisito:** RNF1 · **Prioridad:** Debería

> Como usuario, quiero recuperar el acceso si me olvidé la contraseña.

- [ ] Ingreso mi mail y me llega un link para elegir una contraseña nueva. El link vence en 1 hora y sirve una sola vez.
- [ ] El mensaje es el mismo exista o no una cuenta con ese mail, así no se puede averiguar quién está registrado.
- [ ] La contraseña nueva tiene que cumplir las reglas de HU-14.
- [ ] Al cambiarla se cierran todas mis sesiones abiertas.

---

## Sprint 3 · Reservas

### HU-06 · Solicitar una reserva (docente)
**Tarea:** S3-01 · **Requisito:** RF2 · **Prioridad:** Debe

> Como docente, quiero solicitar una reserva indicando cátedra, motivo, fecha y horario.

- [ ] Desde un resultado de búsqueda puedo pedir la reserva, con la fecha y el horario ya cargados.
- [ ] Cátedra, motivo, fecha y horario son obligatorios. Si falta alguno, no se envía y se marca el campo.
- [ ] El motivo se elige de una lista: clase especial, parcial, recuperatorio u otro.
- [ ] Si la reserva es válida, queda confirmada y veo un mensaje de confirmación.

### HU-07 · Bloquear reservas solapadas
**Tarea:** S3-02 · **Requisito:** RF3 · **Prioridad:** Debe

> Como sistema, quiero impedir que se confirme una reserva que se solapa con otra en la misma aula.

- [ ] Si la nueva reserva se pisa con una existente en la misma aula, se rechaza y el usuario ve con qué horario choca.
- [ ] Una reserva contigua a otra se acepta.
- [ ] Una reserva en el mismo horario pero en otra aula se acepta.
- [ ] La validación se hace en el backend: aunque se llame a la API directamente, no se puede crear un solapamiento.
- [ ] Hay tests para: mismo horario, solapamiento parcial al inicio, solapamiento parcial al final, una reserva que contiene a otra, reservas contiguas y otra aula.

### HU-08 · Reservar sala de estudio (alumnos y centro de estudiantes)
**Tarea:** S3-03 · **Requisito:** RNF1 · **Prioridad:** Debe

> Como alumno o centro de estudiantes, quiero reservar salas de estudio grupales o espacios de lectura.

- [ ] Puedo reservar salas de estudio y espacios de lectura indicando fecha, horario y motivo.
- [ ] No puedo reservar aulas ni laboratorios: la opción no aparece y la API lo rechaza.
- [ ] Se aplica la misma validación de solapamientos que en HU-07.

### HU-09 · Ver mis reservas
**Tarea:** S3-04 · **Prioridad:** Debe

> Como usuario, quiero ver el listado de mis reservas.

- [ ] Veo mis reservas futuras ordenadas por fecha, con espacio, sede, fecha, horario y motivo.
- [ ] Solo veo las mías. El administrador ve las de todos.
- [ ] Si no tengo reservas, veo un mensaje que lo dice.

---

## Sprint 4 · Gestión

### HU-10 · Cancelar una reserva
**Tarea:** S4-01 · **Prioridad:** Debe

> Como usuario, quiero cancelar una reserva propia.

- [ ] Desde "Mis reservas" puedo cancelar una reserva futura, después de confirmar en un diálogo.
- [ ] Al cancelarla, el espacio vuelve a aparecer libre en la búsqueda para ese horario.
- [ ] No puedo cancelar reservas de otros. El administrador sí puede.

### HU-11 · Modificar una reserva
**Tarea:** S4-02 · **Requisito:** RF3 · **Prioridad:** Debería

> Como usuario, quiero modificar la fecha, el horario o el motivo de una reserva propia.

- [ ] Puedo cambiar fecha, horario y motivo de una reserva futura.
- [ ] El cambio se revalida contra solapamientos sin contar la propia reserva (moverla 30 minutos dentro de su mismo horario no choca consigo misma).
- [ ] Si el cambio genera un solapamiento, se rechaza y la reserva original queda como estaba.

### HU-12 · Reservas periódicas (docente)
**Tarea:** S4-03 · **Requisito:** RF2 · RF3 · **Prioridad:** Podría

> Como docente, quiero reservar el mismo espacio todas las semanas en un día y horario fijos hasta una fecha de fin.

- [ ] Indico día de la semana, horario y fecha de fin, y se crea una reserva por cada semana.
- [ ] Si alguna de las fechas se solapa, no se crea ninguna y veo qué fechas chocan (todo o nada).
- [ ] Puedo cancelar todas las reservas de la serie juntas.

### HU-13 · Uso desde PC y celular
**Tareas:** S1-06, S2-05, S2-06, S3-05, S4-04 · **Requisito:** RNF3 · **Prioridad:** Debe

> Como usuario, quiero usar el sistema desde la PC o el celular sin problemas de visualización.

- [ ] Todas las pantallas se ven y se usan bien a 360 px de ancho (celular) y a 1280 px (PC).
- [ ] No aparece scroll horizontal en ninguna pantalla.
- [ ] Los botones y campos se pueden tocar cómodamente en el celular.
