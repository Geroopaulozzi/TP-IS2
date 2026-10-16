# Cómo trabajamos en el repo

Reglas cortas para no pisarnos entre los cinco. El proyecto es una demo local, así que la idea es mantener orden sin burocracia.

## Ramas

- `main` siempre tiene que levantar y pasar los tests, con al menos **80% de cobertura**. No se commitea directo a `main`.
- Cada tarea va en su propia rama, creada desde `main` actualizado:

  ```bash
  git checkout main
  git pull
  git checkout -b S2-01-login
  ```

- Nombre de la rama: `<ID de la tarea>-<descripción corta>`, por ejemplo `S1-05-datos-prueba` o `S2-06-pantalla-busqueda`.
- Ramas cortas: mejor varios pull requests chicos que uno enorme al final del sprint.

## Commits

- Mensajes en español, en infinitivo y que digan qué cambia: `Agregar endpoint de login`, `Corregir filtro por sede`.
- Si una rama quedó atrás de `main`, traer los cambios antes de abrir el PR:

  ```bash
  git fetch
  git merge origin/main
  ```

## Pull requests

1. Subir la rama (`git push -u origin <rama>`) y abrir el PR contra `main` en GitHub.
2. En la descripción: qué tarea cierra (ej. `S2-01`) y cómo probarlo.
3. Lo revisa **otro integrante**. Alcanza con una revisión rápida: que levante, que los tests pasen y que haga lo que dice la tarea.
4. Quien abrió el PR lo mergea una vez aprobado y borra la rama.

## Antes de pedir revisión

- [ ] Lo que agregaste tiene sus tests.
- [ ] Los tests pasan y la cobertura es de al menos 80%: `cd backend && pytest` y `cd frontend && npm test`. Los dos comandos miden la cobertura solos y fallan si no se llega.
- [ ] En el PR, el check **Tests** de GitHub está en verde.
- [ ] Si tocaste pantallas, las probaste en tamaño PC y celular (herramientas de desarrollo del navegador).
- [ ] Si agregaste algo que hay que instalar o configurar, está en el README correspondiente.

## Dónde está cada cosa

- Planificación y reparto de tareas: [`docs/planificacion.html`](docs/planificacion.html)
- Historias de usuario y criterios de aceptación: [`docs/backlog.md`](docs/backlog.md)
- Bocetos de las pantallas: [`docs/wireframes.html`](docs/wireframes.html)
- Resumen de diseño: [`docs/resumen-diseno.md`](docs/resumen-diseno.md). Si tomás una decisión nueva, agregala ahí.
