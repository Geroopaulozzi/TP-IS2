# Backlog · Proyecto Reserva

Historias de usuario con sus criterios de aceptación. Una historia está terminada cuando cumple todos sus criterios y la [definición de terminado](planificacion.html#dod).

- **Prioridad:** *Debe* = obligatorio para la entrega · *Debería* = importante, se hace si llegamos · *Podría* = lo primero que se recorta.
- **ID de tarea:** el que figura en [`planificacion.html`](planificacion.html), que es donde está el responsable.
- Las reglas marcadas como **(propuesta)** son decisiones nuestras que no salen del enunciado. Se confirman en la planning del Sprint 2.

## Estado

| Historia | Sprint | Estado |
|---|---|---|
| HU-01 Iniciar sesión | 2 | ✓ Hecha |
| HU-02 Acceso según el rol | 2 | ✓ Hecha |
| HU-03 Buscar aulas libres | 2 | ✓ Hecha |
| HU-04 Filtrar la búsqueda | 2 | ✓ Hecha |
| HU-05 Búsqueda rápida | 2 | ✓ Hecha |
| HU-14 Reglas de contraseña | 2 | ✓ Hecha |
| HU-15 Registrarse y verificar el mail | 2 | Casi: falta la pantalla del admin para asignar roles |
| HU-16 Recuperar la contraseña | 2 | ✓ Hecha |
| HU-06 Solicitar una reserva (docente) | 3 | ✓ Hecha |
| HU-07 Bloquear reservas solapadas | 3 | ✓ Hecha |
| HU-08 Reservar sala de estudio | 3 | ✓ Hecha |
| HU-09 Ver mis reservas | 3 | ✓ Hecha |
| HU-10 Cancelar una reserva | 4 | Pendiente |
| HU-11 Modificar una reserva | 4 | Pendiente |
| HU-12 Reservas periódicas | 4 | Pendiente |
| HU-13 Uso desde PC y celular | Todos | Falta revisar en un navegador real (S4-04) |

Un criterio se tilda cuando está hecho y tiene tests que lo prueban.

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
**Tarea:** S2-01 · **Requisito:** RNF1 · **Prioridad:** Debe · **Estado:** ✓ Hecha

> Como usuario, quiero iniciar sesión con usuario y contraseña para acceder al sistema.

- [x] Con usuario y contraseña correctos, entro al sistema y veo la pantalla de búsqueda.
- [x] Con datos incorrectos, veo un mensaje genérico ("Usuario o contraseña incorrectos") que no dice cuál de los dos falló.
- [x] Las contraseñas se guardan hasheadas, nunca en texto plano.
- [x] Si no inicié sesión, cualquier pantalla o endpoint protegido me manda al login (la API responde 401).
- [x] Puedo cerrar sesión, y después de eso no puedo volver a entrar sin loguearme.

### HU-02 · Acceso según el rol
**Tarea:** S2-02 · **Requisito:** RNF1 · **Prioridad:** Debe · **Estado:** ✓ Hecha

> Como sistema, quiero que cada usuario solo pueda hacer lo que su rol le permite.

- [x] Cada usuario tiene exactamente un rol: docente, alumno, centro de estudiantes o administrador.
- [x] Si un usuario intenta una acción que su rol no permite, la API responde 403 y la pantalla muestra un mensaje claro.
- [x] La interfaz no muestra opciones que el rol no puede usar.
- [x] Los datos de prueba incluyen al menos un usuario por rol, con credenciales anotadas en el README para la demo.

### HU-03 · Buscar aulas libres por fecha y horario
**Tarea:** S2-03 · **Requisito:** RF1 · **Prioridad:** Debe · **Estado:** ✓ Hecha

> Como usuario, quiero buscar aulas por fecha y franja horaria para ver cuáles están libres.

- [x] Ingreso una fecha, una hora de inicio y una hora de fin, y veo los espacios que no tienen reservas que se solapen con ese horario.
- [x] Un espacio con una reserva contigua (que termina justo cuando empieza mi franja) sí aparece como libre.
- [x] Cada resultado muestra nombre, tipo, sede, capacidad y equipamiento.
- [x] Si falta un dato, el horario no es válido o la fecha ya pasó, veo un mensaje de error y no se hace la búsqueda.
- [x] Si no hay espacios libres, veo un mensaje que lo dice (no una lista vacía sin explicación).

### HU-04 · Filtrar la búsqueda
**Tarea:** S2-04 · **Requisito:** RF1 · **Prioridad:** Debe · **Estado:** ✓ Hecha

> Como usuario, quiero filtrar por capacidad mínima, sede y equipamiento para encontrar un espacio que me sirva.

- [x] Puedo filtrar por capacidad mínima: solo aparecen espacios con capacidad mayor o igual a la indicada.
- [x] Puedo filtrar por sede.
- [x] Puedo filtrar por equipamiento (proyector, PCs). Si elijo varios, solo aparecen los espacios que tienen **todos**.
- [x] Los filtros son opcionales y se pueden combinar entre sí y con la fecha y el horario.

### HU-05 · Búsqueda rápida
**Tarea:** S2-07 · **Requisito:** RNF2 · **Prioridad:** Debe · **Estado:** ✓ Hecha

> Como usuario, quiero que la búsqueda responda en menos de 2 segundos.

- [x] Con la base local cargada con un volumen realista (como mínimo 200 espacios y 5.000 reservas), la búsqueda con todos los filtros responde en menos de 2 segundos.
- [x] La medición queda en un script o test que cualquiera puede volver a correr.

### HU-14 · Reglas de contraseña
**Tarea:** S2-09 · **Requisito:** RNF1 · **Prioridad:** Debería · **Estado:** ✓ Hecha

> Como usuario, quiero que el sistema me exija una contraseña segura para que mi cuenta sea difícil de adivinar.

- [x] Toda contraseña nueva (al registrarse o al restablecerla) tiene al menos 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial.
- [x] Si no cumple, veo todas las reglas que faltan juntas, no de a una.
- [x] Los usuarios de prueba de la demo también cumplen las reglas.

### HU-15 · Registrarse y verificar el mail
**Tarea:** S2-10 · S2-12 · **Requisito:** RNF1 · **Prioridad:** Debería · **Estado:** Casi: falta la pantalla del admin para asignar roles

> Como persona nueva, quiero crear mi cuenta con mi mail y confirmarlo para empezar a usar el sistema.

- [x] Me registro con nombre, usuario, mail y contraseña. Usuario y mail no pueden estar repetidos.
- [x] Al registrarme me llega un mail con un link para verificar la cuenta. El link vence a las 24 horas y sirve una sola vez.
- [x] Hasta que verifico el mail no puedo iniciar sesión, y el mensaje me lo explica.
- [x] Puedo pedir que me reenvíen el mail de verificación.
- [ ] Las cuentas nuevas son de alumno. El rol docente o centro de estudiantes lo asigna el administrador. *(se puede por la API: `PATCH /usuarios/{id}/rol`; falta la pantalla)*
- [x] Puedo iniciar sesión con mi usuario o con mi mail.

### HU-16 · Recuperar la contraseña
**Tarea:** S2-11 · S2-12 · **Requisito:** RNF1 · **Prioridad:** Debería · **Estado:** ✓ Hecha

> Como usuario, quiero recuperar el acceso si me olvidé la contraseña.

- [x] Ingreso mi mail y me llega un link para elegir una contraseña nueva. El link vence en 1 hora y sirve una sola vez.
- [x] El mensaje es el mismo exista o no una cuenta con ese mail, así no se puede averiguar quién está registrado.
- [x] La contraseña nueva tiene que cumplir las reglas de HU-14.
- [x] Al cambiarla se cierran todas mis sesiones abiertas.

---

## Sprint 3 · Reservas

### HU-06 · Solicitar una reserva (docente)
**Tarea:** S3-01 · **Requisito:** RF2 · **Prioridad:** Debe · **Estado:** ✓ Hecha

> Como docente, quiero solicitar una reserva indicando cátedra, motivo, fecha y horario.

- [x] Desde un resultado de búsqueda puedo pedir la reserva, con la fecha y el horario ya cargados.
- [x] Cátedra, motivo, fecha y horario son obligatorios. Si falta alguno, no se envía y se marca el campo.
- [x] El motivo se elige de una lista: clase especial, parcial, recuperatorio u otro.
- [x] Si la reserva es válida, queda confirmada y veo un mensaje de confirmación.

### HU-07 · Bloquear reservas solapadas
**Tarea:** S3-02 · **Requisito:** RF3 · **Prioridad:** Debe · **Estado:** ✓ Hecha

> Como sistema, quiero impedir que se confirme una reserva que se solapa con otra en la misma aula.

- [x] Si la nueva reserva se pisa con una existente en la misma aula, se rechaza y el usuario ve con qué horario choca.
- [x] Una reserva contigua a otra se acepta.
- [x] Una reserva en el mismo horario pero en otra aula se acepta.
- [x] La validación se hace en el backend: aunque se llame a la API directamente, no se puede crear un solapamiento.
- [x] Hay tests para: mismo horario, solapamiento parcial al inicio, solapamiento parcial al final, una reserva que contiene a otra, reservas contiguas y otra aula.

### HU-08 · Reservar sala de estudio (alumnos y centro de estudiantes)
**Tarea:** S3-03 · **Requisito:** RNF1 · **Prioridad:** Debe · **Estado:** ✓ Hecha

> Como alumno o centro de estudiantes, quiero reservar salas de estudio grupales o espacios de lectura.

- [x] Puedo reservar salas de estudio y espacios de lectura indicando fecha, horario y motivo.
- [x] No puedo reservar aulas ni laboratorios: la opción no aparece y la API lo rechaza.
- [x] Se aplica la misma validación de solapamientos que en HU-07.

### HU-09 · Ver mis reservas
**Tarea:** S3-04 · **Prioridad:** Debe · **Estado:** ✓ Hecha

> Como usuario, quiero ver el listado de mis reservas.

- [x] Veo mis reservas futuras ordenadas por fecha, con espacio, sede, fecha, horario y motivo.
- [x] Solo veo las mías. El administrador ve las de todos.
- [x] Si no tengo reservas, veo un mensaje que lo dice.

---

## Sprint 4 · Gestión

### HU-10 · Cancelar una reserva
**Tarea:** S4-01 · **Prioridad:** Debe · **Estado:** Pendiente (Sprint 4)

> Como usuario, quiero cancelar una reserva propia.

- [ ] Desde "Mis reservas" puedo cancelar una reserva futura, después de confirmar en un diálogo.
- [ ] Al cancelarla, el espacio vuelve a aparecer libre en la búsqueda para ese horario.
- [ ] No puedo cancelar reservas de otros. El administrador sí puede.

### HU-11 · Modificar una reserva
**Tarea:** S4-02 · **Requisito:** RF3 · **Prioridad:** Debería · **Estado:** Pendiente (Sprint 4)

> Como usuario, quiero modificar la fecha, el horario o el motivo de una reserva propia.

- [ ] Puedo cambiar fecha, horario y motivo de una reserva futura.
- [ ] El cambio se revalida contra solapamientos sin contar la propia reserva (moverla 30 minutos dentro de su mismo horario no choca consigo misma).
- [ ] Si el cambio genera un solapamiento, se rechaza y la reserva original queda como estaba.

### HU-12 · Reservas periódicas (docente)
**Tarea:** S4-03 · **Requisito:** RF2 · RF3 · **Prioridad:** Podría · **Estado:** Pendiente (Sprint 4)

> Como docente, quiero reservar el mismo espacio todas las semanas en un día y horario fijos hasta una fecha de fin.

- [ ] Indico día de la semana, horario y fecha de fin, y se crea una reserva por cada semana.
- [ ] Si alguna de las fechas se solapa, no se crea ninguna y veo qué fechas chocan (todo o nada).
- [ ] Puedo cancelar todas las reservas de la serie juntas.

### HU-13 · Uso desde PC y celular
**Tareas:** S1-06, S2-05, S2-06, S3-05, S4-04 · **Requisito:** RNF3 · **Prioridad:** Debe · **Estado:** Falta revisar las pantallas en un navegador real (S4-04)

> Como usuario, quiero usar el sistema desde la PC o el celular sin problemas de visualización.

- [ ] Todas las pantallas se ven y se usan bien a 360 px de ancho (celular) y a 1280 px (PC).
- [ ] No aparece scroll horizontal en ninguna pantalla.
- [ ] Los botones y campos se pueden tocar cómodamente en el celular.
