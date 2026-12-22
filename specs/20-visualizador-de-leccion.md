# SPEC 20 — Visualizador de lección

> **Status:** Aprobado
> **Depends on:** SPEC 01 (breakpoints y escala fluida), SPEC 21 (unión `ResourceValidTypes`, ya implementada), backend SPEC 10 (`completed-lessons`) y backend SPEC 13 (`curriculum` y `resume`), ambas aprobadas
> **Date:** 2026-12-02 (revisada el 2026-12-17 contra el contrato real del backend)
> **Implementación:** usar el skill `/impeccable` para la parte visual.
> **Objective:** Reescribir `LessonViewerPageComponent` (`/enrollment/:id_enrollment[/lesson/:id_lesson]`) para que coincida con el artboard "Visualizador de lecciones" del artifact de diseño: índice de curso con progreso, visor por tipo de contenido (video / imagen / documento como placeholder), marcar lección como vista, navegación anterior/siguiente y autoavance al terminar el video. Los comentarios salen a la SPEC 22. Sólo modo claro.

## Por qué existe esta spec

La página existe y es un esqueleto. Hoy renderiza `app-list-of-content` a la izquierda y un
`app-vjs-player` o un `<img>` a la derecha, y nada más:

- **No muestra el título ni la descripción de la lección** aunque las trae del backend. El `.scss`
  arrastra seis reglas huérfanas (`.container-title-lesson`, `.skeleton-box`,
  `.container-reserved-space`, `.box-shadow`, `.content-image`, `.container-media-player`) que
  parecen el resto de un intento revertido de mostrarlas, y en cambio `.lesson-image`, que el
  template sí usa, no tiene ninguna regla.
- **No hay navegación anterior/siguiente.** Moverse entre lecciones sólo pasa clickeando el acordeón,
  que hace `navigateByUrl` completo.
- **No escribe progreso.** `EnrollmentService.markLessonAsCompleted` / `unmarkLessonAsCompleted`
  existen desde `cc863cc` y están alineados con el contrato, pero **nadie los llama**: ni
  `EnrollmentState` ni la página. `Enrollment.completed_lessons` y `Enrollment.progress` nunca
  cambian desde el front.
- **No lee `completed_lessons`** ni el visor ni el acordeón, así que el temario no puede mostrar
  tildes ni "x de y vistas".
- **No usa el curriculum.** `CourseService.getCurriculumByCourseId` (`course.service.ts:104`) y los
  tipos `CourseCurriculum` / `CurriculumModule` / `CurriculumLesson`
  (`course/models/course.model.ts:43-65`) ya están escritos y **no los consume nadie**. Lo mismo con
  `LessonState.position` e `isCourseCompleted`, que sólo se llenan por el camino `resume`.

### Sobre el artifact de diseño

El artboard no se puede leer con herramientas: su HTML es un cascarón de 81 KB cuyo `<body>` es
`<div id="root">Loading…</div>` más un `app.js` que trae el contenido de la DB del appifact en
runtime. Se recorrió con automatización de Chrome y se verificaron las variantes en vivo con sus
knobs (`aspecto`, `tipo`, `vídeo-Terminado`, `índice`, `comentarios`). Queda anotado acá porque la
SPEC 11 cita el mismo artifact por URL y esa URL, sola, no alcanza para reconstruir el diseño.

## El diseño

El artboard son tres columnas sobre papel claro, con el header de la app arriba. **Acá se
implementan dos**: índice y contenido. La tercera (comentarios) es la SPEC 22.

| Zona | Contenido |
|---|---|
| **Índice** (izq) | "Contenido del curso", barra de progreso y `4/12`, botón colapsar. Acordeón `N. Título` con `x/y vistas`. Fila de lección: círculo de estado (tilde verde = vista, play teal = actual, vacío = pendiente) y título. **Sin subtítulo de tipo** — ver Decisión 2. La fila actual va resaltada en teal claro. |
| **Media** (centro) | Marco oscuro redondeado. Debajo `Módulo 2 · Investigación · Lección 2 de 4` en teal, título grande, `✓ Marcar como vista`, descripción, pie `‹ Anterior` / `Siguiente lección ›`. El botón `💬 Comentarios N` del artboard **no se renderiza** en esta entrega. |
| **Comentarios** (der) | Fuera de alcance — SPEC 22. El layout se arma en dos columnas de modo que sumar el panel a la derecha después no obligue a rehacer la página. |

**Índice colapsado**: se reduce a una píldora flotante `≡ Contenido ▬▬ 4/12` sobre el media, que se
ensancha.

**Tipos de lección** (el knob `tipo` tiene exactamente tres valores):

- `vídeo` — player con barra teal, pausa, retroceder 10 s, volumen, `4:12 / 11:05`, `1x`, CC, pantalla completa.
- `imagen` — marco oscuro con la imagen contenida y botón expandir abajo a la derecha.
- `documento` — en el artboard es un visor PDF (barra con nombre de archivo, paginador `‹ 1 / 8 ›`,
  `− 100% +`, descargar, hoja blanca renderizada). Acá se resuelve con **placeholder** — ver
  Decisiones.

**Video terminado**: velo oscuro sobre el player con `SIGUIENTE LECCIÓN` (teal, uppercase,
letter-spacing), el título de la próxima, `Módulo 2`, un anillo de cuenta regresiva con `5`, y los
botones `▶ Ir ahora` (blanco) y `Cancelar` (outline). El `icono Documento ·` que el artboard pone
antes del módulo se cae por la Decisión 2: el curriculum no sabe de qué tipo es la próxima lección.

## La brecha con el repo

| El diseño pide | Estado real |
|---|---|
| `Marcar como vista` | Endpoints verificados y servicio ya alineado (`enrollment.service.ts:77,88`). Falta que el estado y la página los llamen con el `id_course` de la inscripción |
| `x/y vistas` por módulo, barra de progreso, `Lección N de M` | Todo está en `GET /courses/:id_course/curriculum`, que el front sabe pedir (`course.service.ts:104`) y no pide |
| `Anterior` / `Siguiente lección` | No existe prev/next en la página. `GET /lessons/next/:id_enrollment` **se eliminó** del backend; el reemplazo es `position ± 1` sobre el curriculum |
| Icono por tipo en el índice | El curriculum no trae el tipo de la lección (`course-curriculum.response.dto.ts:2-9`). Queda fuera del MVP |
| Tipo `documento` | El backend sólo puede mandar `'image'` o `'video'`; `'document'` existe en la unión a propósito y nada más. La rama del visor se escribe igual, con placeholder |
| Comentarios | Sólo están los modelos (`lesson-comment/models/`). Todo lo demás es SPEC 22 |

## Decisiones

### 1. El curriculum es la única fuente del visor

El índice, la barra de progreso, el `x/y vistas` por módulo, el `Lección N de M` del breadcrumb y
anterior/siguiente salen **todos** de `GET /courses/:id_course/curriculum`, en una sola llamada:

- **prev/next** = la lección con `position ± 1` sobre el aplanado, buscada en el árbol que ya está en
  memoria. `Anterior` deshabilitado en `position === 0`, `Siguiente` en `position === total_lessons - 1`.
- **barra de progreso** = `completed_count / total_lessons` del curriculum, no `Enrollment.progress`.
  El backend los calcula con el mismo helper (`find-course-curriculum.ts:43-46` y
  `mark-lesson-as-completed.ts:45-48` llaman los dos a `calculateEnrollmentProgress`), así que no
  discrepan; se usa el del curriculum porque es el mismo objeto del que salen los tildes de al lado.
- **marcar / desmarcar** = update optimista sobre el `is_completed` de esa lección (y el
  `completed_count` derivado), y reconciliación recargando el curriculum con la respuesta del
  endpoint. Si el PUT/DELETE falla, rollback al valor previo capturado.

Esto reemplaza dos decisiones de la versión anterior de esta spec, que aplanaba `ModulePopulated` en
el cliente y derivaba el total de ahí. **El visor deja de usar `ModuleService.getModulesByCourseId`**
—se va el `modulesResource` de la página—. `list-of-content` y `modules-accordion` **no se tocan**:
los sigue usando `course-page` como temario pre-compra.

El `id_course` que el curriculum necesita sale de la inscripción
(`EnrollmentDetailed.course.id_course`), que la página ya carga por `:id_enrollment`. El curriculum
exige estar inscripto (401 si no: `find-course-curriculum.ts:33-37`), así que el orden es
inscripción → curriculum, no en paralelo.

La lección en sí **no** sale del curriculum (que sólo trae `id`, `title`, `lesson_number`,
`is_completed` y `position`): sigue viniendo de `LessonState`, por `:id_lesson` o por
`enrollments/:id/resume`.

### 2. Sin íconos por tipo en el índice para el MVP

`CurriculumLessonDto` no incluye el tipo de la lección
(`course-curriculum.response.dto.ts:2-9`). Cada fila del índice muestra **sólo estado** (vista /
actual / pendiente) **y título**; se cae el subtítulo `icono + Video|Documento|Imagen` del artboard,
y también el icono de tipo del overlay de fin de video. Agregar el tipo al DTO del curriculum
**queda como deuda técnica** — es un cambio chico del lado del backend (el use case ya recorre las
lecciones pobladas) y un `@switch` con `default` del lado del front.

La alternativa —pedir los módulos poblados sólo para pintar íconos— devolvía la segunda llamada que
la Decisión 1 elimina, y a cambio de un adorno.

### 3. El trabajo guardado en el stash es sólo referencia

`stash@{0}` (`spec-20: implementacion previa a la aprobacion de la spec`, 2026-12-03) se escribió
contra `LessonContentType` y contra el aplanado de `ModulePopulated`, y las dos cosas dejaron de
aplicar: la SPEC 21 borró la unión y la Decisión 1 cambió la fuente del índice. **La spec se
implementa desde cero sobre `main`**; el stash se consulta como referencia visual y nada más, y no se
hace `stash pop`.

### 4. Los comentarios salen de esta spec

Pasan a una **SPEC 22** propia, posterior. Quedan fuera de la 20: `lesson-comments-panel`,
`lesson-comment-thread`, el service / state / mapper de `lesson-comment`, el alias
`@lesson-comment/*` y el botón `Comentarios N` del bloque de meta. Los modelos que ya están en `main`
(`lesson-comment/models/lesson-comment.model.ts` y `.response.ts`) **se quedan como están**: no
estorban y son el punto de partida de la 22.

Motivo: el panel es la mitad del trabajo de esta pantalla (composer, paginación acumulativa, hilos,
respuestas bajo demanda, estado de borrado) y no comparte nada con el visor salvo el `id_lesson`.
Mezclarlos hacía una entrega que no se puede verificar por partes.

Consecuencia sobre el layout: **dos columnas** (índice + contenido), armadas de modo que el panel
derecho entre después sin rehacer la página — el grid se declara con la tercera columna prevista y
colapsada, y el bloque de meta deja el hueco del botón.

### Las que se mantienen

- **Sí:** front completo contra contrato documentado, mismo criterio que las SPEC 10 y 13. Donde el
  backend no responda, el componente degrada sin romper.
- **Sí:** el **documento se resuelve con un placeholder**, no con un visor PDF real. El marco oscuro
  con icono, nombre de archivo y botón Descargar/Abrir respeta la estética sin sumar `pdfjs-dist`.
  El `CLAUDE.md` pide no agregar dependencias sin preguntar, y un visor con paginador y zoom propios
  es una feature en sí misma, no un detalle de esta pantalla. Queda en deuda.
- **Sí:** se mantiene `video.js` y se le escribe skin propio. Hoy el skin viene de dos `<link>` a
  unpkg **dentro del template del componente** (`vjs-player.component.html:1-2`), con CSS v7 contra
  runtime v8, y el target `build` de `angular.json` no carga ningún CSS de video.js. O sea: el player
  depende de dos requests a una CDN para no verse roto. Reemplazarlo por `<video>` con controles a
  mano significaba reimplementar buffering, velocidad, subtítulos y pantalla completa.
- **Sí:** la ruta queda como está (`/enrollment/:id_enrollment[/lesson/:id_lesson]`). El
  `/learn/:courseId/:lessonId` del artboard es rótulo de maqueta; la clave de inscripción es lo que
  el backend necesita para resolver la lección a retomar, y migrar obligaba a resolverla a partir del
  `courseId` en cada entrada.
- **Sí:** `Marcar como vista` **alterna**, y además se marca solo cuando termina el video. Para
  documento e imagen queda sólo manual: no hay evento de "terminado" que no sea inventado.
- **Sí:** el autoavance corre con cuenta regresiva de 5 s y `Cancelar`. Con
  `prefers-reduced-motion` el anillo no anima, pero el timer sigue: la preferencia es sobre
  movimiento, no sobre comportamiento.
- **Sí:** abajo de `lg` (1024 px) el índice deja de ser columna y pasa a panel deslizante sobre el
  contenido. El artboard es sólo desktop; apilarlo en vertical dejaba el temario a tres pantallas de
  scroll.
- **Sí: sidebar nueva, no una variante de la existente.** `list-of-content` + `modules-accordion` los
  comparte `course-page` como temario pre-compra, con candados y duración. El índice del visor
  difiere en casi todo (barra de progreso, `x/y vistas`, círculo de estado, fila activa, sin
  candado) y además come otro modelo (`CurriculumModule`, no `ModulePopulated`). Se crea
  `lesson/components/lesson-index/` y **no se toca** `list-of-content`.
- **No:** validación en runtime de lo que llega del backend. Vale el mismo criterio del resto del
  repo: el mapper normaliza, no valida.

## Contrato con el backend

Todo lo de esta sección está **verificado leyendo `../udemix-backend`**.

### Progreso — `PUT` / `DELETE /api/enrollments/completed-lessons`

Montaje en `presentation/routes.ts:39`; rutas en `enrollment/enrollment-routes.ts:52-62`. **No hay
ruta por `:id_enrollment/lessons/:id_lesson/complete`** — lo que la versión anterior de esta spec
asumía no existe.

```
PUT    /api/enrollments/completed-lessons   body { id_course , id_lesson }  → ApiResponse<EnrollmentResponseDTO>
DELETE /api/enrollments/completed-lessons   body { id_course , id_lesson }  → ApiResponse<EnrollmentResponseDTO>
```

- El body es `{ id_course , id_lesson }` y los dos campos son obligatorios: faltando cualquiera, 400
  (`enrollment-controller.ts:136` y `:149`). La inscripción la resuelve el backend con el `id_user`
  del JWT más el `id_course` (`mark-lesson-as-completed.ts:36-37`), por eso el id de inscripción no
  viaja.
- **Ninguno de los dos es idempotente.** Marcar algo ya completado devuelve 400
  (`mark-lesson-as-completed.ts:39-40`) y desmarcar algo no completado también
  (`unmark-lesson-as-completed.ts:37-38`). El visor nunca debe mandar la operación que ya refleja el
  estado que tiene; el toggle se calcula contra `is_completed` del curriculum y, si igual llega un
  400, se hace rollback y se recarga el curriculum (el servidor manda).
- Otros errores: 404 si el curso, la lección, el usuario o la inscripción no existen; 400 si la
  lección no pertenece al curso indicado (`mark-lesson-as-completed.ts:31`) o si el curso no tiene
  lecciones (`:49`).
- La respuesta es la **inscripción entera** con `progress`, `completed_lessons`, `last_lesson`,
  `last_accessed_at` y `completed_at` ya recalculados
  (`mark-lesson-as-completed.ts:51-60`). El controller devuelve la entidad, que se arma sobre
  `EnrollmentMapper.fromEnrollmentResponseDTO` (`infraestructure/mappers/enrollment.mapper.ts:7-21`
  vía `enrollment-datasource-impl.ts:83`): ids ya en `string`, fechas ISO por el cable. El
  `EnrollmentResponseDto` del front es un subconjunto de eso, así que **el mapper del front no
  cambia**.
- Efecto lateral útil: `last_accessed_at` se actualiza en cada marca/desmarca, que es justo lo que
  alimenta el hero "Seguí donde lo dejaste" de la biblioteca.

### Navegación — `GET /api/courses/:id_course/curriculum`

Ruta en `course/course-routes.ts:28-32` (declarada **antes** de `/:id` a propósito), DTO en
`domain/dtos/course/course-curriculum.response.dto.ts:2-27`:

```ts
interface CurriculumLessonDto {
    id : string, title : string, lesson_number : number,
    is_completed : boolean,
    position : number,      // índice 0-based en el aplanado del curso
}
interface CurriculumModuleDto {
    id : string, title : string, unit : number,
    lessons : CurriculumLessonDto[],
}
interface CourseCurriculumResponseDto {
    id_course : string, total_lessons : number, completed_count : number,
    progress : number, is_course_completed : boolean,
    resume_lesson_id : string | null,   // null si el curso no tiene lecciones
    modules : CurriculumModuleDto[],
}
```

- Requiere JWT y **estar inscripto**, salvo dueño del curso o admin: si no, 401
  (`find-course-curriculum.ts:33-37`). 404 si el curso no existe (`:30`).
- `position` se asigna recorriendo los módulos en orden y las lecciones en el orden del array, con un
  contador global (`find-course-curriculum.ts:50-63`). Es el único orden que define el aplanado: el
  front **no** reordena por `unit` ni por `lesson_number`.
- `resume_lesson_id` sale del mismo helper que el endpoint de resume (`pickResumeLesson`,
  `find-course-curriculum.ts:48`), así que los dos nunca sugieren lecciones distintas.
- No trae el tipo de contenido ni `duration_minutes`. De ahí la Decisión 2.
- El front ya lo consume: `CourseService.getCurriculumByCourseId` (`course.service.ts:104-112`) y
  `CourseMapper.mapResponseToCurriculum` (`course.mapper.ts:77-79`, passthrough declarado).

### Lección a retomar — `GET /api/enrollments/:id_enrollment/resume`

Ruta en `enrollment/enrollment-routes.ts:20-24`, DTO en
`domain/dtos/enrollment/resume-lesson.response.dto.ts:3-11`: `{ lesson , is_course_completed ,
position : { index , total } }`, con `lesson` poblada. Es el camino de la URL sin `:id_lesson`, y ya
está cableado en `LessonState.loadResumeLesson` / `position` / `isCourseCompleted`.

**`GET /api/lessons/next/:id_enrollment` ya no existe**: el router de lecciones sólo expone
`new`, `update/:id`, `delete/:id`, `course/:course_id`, `populated/course/:course_id`, `/:id` y
`populated/:id` (`lesson/lesson-routes.ts:13-58`). Cualquier referencia a ese endpoint es vieja.

### Tipos de contenido — cerrado por la SPEC 21

La unión vigente es `ResourceValidTypes = 'image' | 'video' | 'document'`
(`file/models/file.model.ts:9`), y es **más ancha que el contrato a propósito**: el backend sólo
puede mandar `'image'` o `'video'` (enum de Mongo + chequeo de mimetype que 400ea el resto), y
`content_type` no existe allá en ninguna capa. Consecuencias para el visor:

- El `switch` de `lesson-media` **no puede usarse para exhaustividad**: lleva `default`, y ese
  `default` no asume nada — cae en el placeholder de documento, igual que un `resource_type` en
  `null` o un tipo desconocido.
- No hay nada que declarar, mover ni ensanchar: la SPEC 21 ya borró `LessonContentType`, ya puso la
  unión en `file`, ya alineó `lesson.mapper.ts` (el `?? 'image'` no está más) y ya dejó
  `lesson-form-state.ts` tipado con `ResourceValidTypes | null` (`:36`, `:104`). El "daño colateral"
  y la sección "Relación con la SPEC 17" que esta spec traía quedaron sin objeto y se borraron.

### Comentarios — verificado, pero fuera de alcance

Queda anotado para la SPEC 22 y para cerrar los dos puntos que esta spec dejaba sin verificar: el
router se monta en **`/api/comments`** (`presentation/routes.ts:45`) y `findLessonQuestions` **sí
pagina**, con `PaginationDto` sobre la query y respuesta armada por `buildPaginationResponse`
(`lesson-comment/lesson-comment-controller.ts:51-65`).

## Alcance

### Modelos y DTOs

Ninguno nuevo y ninguno modificado. `CourseCurriculum` / `CurriculumModule` / `CurriculumLesson`
(`course/models/course.model.ts:43-65`) y su DTO (`course/models/course.response.ts:42-49`) ya están
escritos y alcanzan.

### Mappers

Sin cambios. `CourseMapper.mapResponseToCurriculum` ya existe.

### Servicios

- `enrollment.service.ts` — sin cambios: `markLessonAsCompleted` / `unmarkLessonAsCompleted`
  (`:77`, `:88`) ya mandan `{ id_course , id_lesson }` contra `enrollments/completed-lessons`.
- `course.service.ts` — sin cambios: `getCurriculumByCourseId` (`:104`) pasa a tener su primer
  consumidor.
- `lesson.service.ts` — los cuatro `catchError` leían `error.errorMessage` sin guarda: un 500 sin
  body JSON tiraba `Cannot read properties of undefined` y se comía el error original. Pasan al
  `apiError` de `@utils/api-error`, como el resto de los servicios. Se van tres `console.log`.

### Estado

**Nuevo** `course/state/course-curriculum-state.ts` (o `lesson/state/lesson-index-state.ts` si queda
más claro al escribirlo — se decide al implementar, pero es **un solo** servicio):

- `rxResource` sobre `getCurriculumByCourseId`, con `params` en `undefined` mientras no haya
  `id_course` (mismo patrón que `EnrollmentState`: con `null` el resource dispara igual).
- `computed`: lista aplanada por `position`, `lessonByPosition`, `completedCount`, `totalLessons`,
  `progressRatio`, `moduleStats` (el `x/y vistas` por módulo).
- `toggleLessonCompleted(id_course, id_lesson)`: decide PUT o DELETE según el `is_completed` que
  tiene, aplica el optimista sobre esa lección, llama al servicio, `reload()` del resource al
  responder y rollback al valor previo si falla. `isUpdatingProgress` para bloquear el doble click.

`enrollment-state.ts` no cambia.

### Componentes

| Nuevo | Dónde | Responsabilidad |
|---|---|---|
| `lesson-index` | `lesson/components/` | Sidebar sobre `CurriculumModule[]`, barra de progreso, `x/y vistas`, fila activa y su píldora colapsada |
| `lesson-media` | `lesson/components/` | Switch por `resource_type` con `default` obligatorio: video / imagen / placeholder de documento |
| `lesson-next-overlay` | `lesson/components/` | Velo de fin de video, anillo de 5 s, `Ir ahora` / `Cancelar` |

El bloque de meta (breadcrumb, título, acción `Marcar como vista`, descripción, prev/next) queda en
la plantilla de la página: es de un solo uso.

### Página

`lesson-viewer-page.component.{ts,html,scss}` reescrita:

- Se va el `modulesResource` y el import de `ModuleService`.
- Señal `isIndexOpen` persistida en `localStorage`.
- `computed` para `currentPosition`, `prevLesson`, `nextLesson` y el `Lección N de M`, todos sobre el
  curriculum.
- Se arregla el `this.id_enrollment()!` de `:49`: con el param ausente escribe `undefined` en la
  señal, que el estado trata como "no pidas nada" (`enrollment-state.ts:18`), y la página queda en
  blanco sin error ni loader.
- Con `:id_lesson` ausente, la lección la elige el backend (`resume`); apenas resuelve, la URL **no**
  se reescribe — el breadcrumb y el índice ya se ubican con el `position` del curriculum.

### Player

- Se van los dos `<link>` a unpkg y la clase `vjs-theme-city` del template
  (`vjs-player.component.html:1-2,5`).
- `angular.json` (target **build**, `styles` en `:41-42`) suma
  `node_modules/video.js/dist/video-js.css`.
- Skin propio en `vjs-player.component.scss` con tokens de `@variables`. Ojo: el componente usa
  `ViewEncapsulation.None`, así que sus estilos son globales.
- El input `options` se ensancha (`poster`, `playbackRates`) y se agregan los outputs `ended` y
  `timeupdate`. Se va el `console.log('onPlayerReady')`.

### Arreglo que desbloquea los tests

El target **test** de `angular.json` (`:109-112`) referencia
`node_modules/@videojs/themes/dist/fantasy/index.css`, y `@videojs/themes` no está ni en
`package.json` ni en `node_modules`. Con esa entrada **`ng test` no compila nada**. Se elimina esa
línea y se deja `video-js.css`, que sí existe. Los 7 specs rotos que documenta el `CLAUDE.md` siguen
rotos; no son de esta spec.

## Orden de implementación

**Día 1 — el esqueleto funcional.**

1. `angular.json`: `video-js.css` al target `build`, fuera `@videojs/themes` del target `test`. Se
   van los dos `<link>` a unpkg y `vjs-theme-city` del template de `vjs-player`.
2. Estado del curriculum: el servicio nuevo con su `rxResource`, los `computed` del aplanado y
   `toggleLessonCompleted` con optimista y rollback.
3. `lesson-index`: filas con estado y título, acordeón con `x/y vistas`, barra de progreso, fila
   activa, colapsar / píldora, `isIndexOpen` en `localStorage`.
4. Bloque de meta en la página: breadcrumb `Módulo N · Título · Lección N de M`, título y
   descripción de la lección.
5. Anterior / siguiente por `position ± 1`, con los dos extremos deshabilitados.
6. `Marcar como vista` cableado al toggle, con el tilde y el `x/y vistas` moviéndose en el acto.

Al cerrar el día 1 la página navega, muestra la lección y escribe progreso, aunque el media siga
siendo el `<img>` / player de hoy.

**Día 2 — el media y el pulido.**

7. `lesson-media`: video, imagen y placeholder de documento, con el `default` cubriendo `null` y
   desconocido.
8. `lesson-next-overlay`: outputs `ended` / `timeupdate` del player, autoavance de 5 s, `Cancelar`,
   auto-marcado al terminar el video.
9. Skin propio de video.js con tokens de `@variables`.
10. Responsive: abajo de 1024 px el índice pasa a panel deslizante; chequeo de 390 px.
11. Verificación completa de la lista de abajo.

## Fuera de alcance

- **Comentarios, enteros** — SPEC 22: panel, hilos, composer, service / state / mapper, el alias
  `@lesson-comment/*` y el botón `Comentarios N`. Los modelos que ya están en `main` se quedan.
- Icono por tipo en las filas del índice y en el overlay: el curriculum no manda el tipo. Deuda
  técnica, del lado del backend primero.
- **Lecciones y módulos privados.** El creador va a poder privatizarlos, pero el contrato todavía no
  lo expresa: el curriculum manda el árbol completo y sin flag de visibilidad. Acá el índice no
  dibuja candado y el prev/next no saltea nada. Cuando entre, se decide primero del lado del backend
  si el alumno recibe el árbol **ya filtrado** (deja `position` denso y el prev/next como está) o
  todo con un `is_published`, que obliga a saltear en el recorrido. Por eso `totalLessons` se lee del
  payload y no se cuenta sobre el aplanado: el día que el total deje de ser "lo que hay en el árbol",
  el front no se entera. Hay tres bordes anotados para esa spec: la marca que se pierde al
  re-publicar (el filtrado se persiste en la siguiente escritura, `mark-lesson-as-completed.ts:51-60`),
  el curso que se autocompleta al privatizar la última pendiente, y el módulo que llega con
  `lessons: []`.
- Visor PDF real.
- Que el tipo `documento` funcione de punta a punta: ni el backend lo manda ni el autor puede
  subirlo. Acá sólo queda la rama del visor, con placeholder.
- Darle al autor UI de carga de documentos. Es su propia spec.
- La bandeja `/teacher/pending` del panel de profesor.
- Modo oscuro (el knob `aspecto` del artboard tiene `oscuro`; acá sólo se implementa `claro`).
- Los 7 specs preexistentes que no compilan.
- `duration_minutes`, que el backend sigue sin mandar.
- `totalLessons` y `nextLessonTitle` mockeados en `library-item.util.ts:38,46`.

## Verificación

1. `npm run build` compila con `strict` + `strictTemplates`, y ninguna hoja de componente pasa los
   8 kB de error.
2. `npx ng test --watch=false --browsers=ChromeHeadless` **compila** (hoy ni eso).
3. Con backend en `localhost:4201`, inscripto en un curso con al menos dos módulos:
   - `/enrollment/:id` sin `id_lesson` resuelve la lección a retomar y la muestra con título,
     descripción y breadcrumb `Módulo N · Título · Lección N de M`.
   - El índice abre y cierra; el estado sobrevive a un reload.
   - Click en una lección del índice navega y mueve la fila activa.
   - `Marcar como vista` pone el tilde, sube el `x/y vistas` del módulo y avanza la barra; el
     `completed_count` que vuelve del backend coincide con lo que se pintó. Click de nuevo revierte.
   - Con el botón deshabilitado durante el request, no se puede disparar dos veces la misma
     operación (que daría 400 por no ser idempotente).
   - `Anterior` / `Siguiente lección` cruzan módulos; `Anterior` deshabilitado en la primera
     (`position 0`) y `Siguiente` en la última (`total_lessons - 1`).
   - Al terminar un video aparece el overlay con el título de la próxima; `Cancelar` corta el timer,
     `Ir ahora` navega. Con `prefers-reduced-motion` el anillo no anima pero el timer corre igual.
   - Al terminar el video la lección queda marcada sola, con el mismo tilde que el botón.
   - El tipo `documento` **no** se verifica contra el backend: no lo manda. Se fuerza el
     `resource_type` a mano y se comprueba que caiga en el placeholder, igual que un tipo nulo o
     desconocido.
4. Entrando a `/enrollment/:id` de una inscripción ajena, el 401 del curriculum se muestra como error
   y no deja la página en blanco.
5. Con el backend apagado la página carga, el media muestra su error y el índice degrada: sin
   pantalla en blanco ni excepción en consola.
6. A 1280 px, índice + contenido en dos columnas, con el hueco de la tercera previsto. Abajo de
   1024 px el índice es overlay. A 390 px no hay scroll horizontal.
