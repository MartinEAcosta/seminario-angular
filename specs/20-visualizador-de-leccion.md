# SPEC 20 — Visualizador de lección

> **Status:** Borrador
> **Depends on:** SPEC 01 (breakpoints y escala fluida), SPEC 11 (de donde salen `ModulePopulated`, `computeModuleStats` y el temario compartido), SPEC 17 (de ahí se toman dos ítems sueltos — ver *Relación con la SPEC 17*)
> **Date:** 2026-12-02
> **Implementación:** usar el skill `/impeccable` para la parte visual.
> **Objective:** Reescribir `LessonViewerPageComponent` (`/enrollment/:id_enrollment[/lesson/:id_lesson]`) para que coincida con el artboard "Visualizador de lecciones" del artifact de diseño: índice de curso con progreso, visor por tipo de contenido (video / documento / imagen), marcar lección como vista, panel de comentarios y autoavance al terminar el video. Sólo modo claro.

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
- **No escribe progreso.** `Enrollment.completed_lessons` y `Enrollment.progress` existen en el
  modelo y nunca cambian desde el front: no hay un solo POST/PUT/PATCH sobre `enrollments` en todo
  el repo. `last_accessed_at` —que alimenta el hero "Seguí donde lo dejaste" de la biblioteca— no se
  toca al ver una lección.
- **No lee `completed_lessons`** ni el visor ni el acordeón, así que el temario no puede mostrar
  tildes ni "x de y vistas".

### Sobre el artifact de diseño

El artboard no se puede leer con herramientas: su HTML es un cascarón de 81 KB cuyo `<body>` es
`<div id="root">Loading…</div>` más un `app.js` que trae el contenido de la DB del appifact en
runtime. Se recorrió con automatización de Chrome y se verificaron las variantes en vivo con sus
knobs (`aspecto`, `tipo`, `vídeo-Terminado`, `índice`, `comentarios`). Queda anotado acá porque la
SPEC 11 cita el mismo artifact por URL y esa URL, sola, no alcanza para reconstruir el diseño.

## El diseño

Tres columnas sobre papel claro, header de la app arriba.

| Zona | Contenido |
|---|---|
| **Índice** (izq) | "Contenido del curso", barra de progreso y `4/12`, botón colapsar. Acordeón `N. Título` con `x/y vistas`. Fila de lección: círculo de estado (tilde verde = vista, play teal = actual, vacío = pendiente), título y subtítulo `icono + Video\|Documento\|Imagen`. La fila actual va resaltada en teal claro. |
| **Media** (centro) | Marco oscuro redondeado. Debajo `Módulo 2 · Investigación · Lección 2 de 4` en teal, título grande, `✓ Marcar como vista` y `💬 Comentarios 12`, descripción, pie `‹ Anterior` / `Siguiente lección ›`. |
| **Comentarios** (der) | `Comentarios · 12` y cerrar. Composer con avatar, placeholder "Escribí una duda o un comentario…" y botón `Publicar`. Hilos con badge `Profesor`, `Responder`, `Ocultar/Ver N respuestas` y respuestas anidadas un nivel. Pie `Ver más comentarios`. |

**Índice colapsado**: se reduce a una píldora flotante `≡ Contenido ▬▬ 4/12` sobre el media, que se
ensancha.

**Tipos de lección** (el knob `tipo` tiene exactamente tres valores):

- `vídeo` — player con barra teal, pausa, retroceder 10 s, volumen, `4:12 / 11:05`, `1x`, CC, pantalla completa.
- `documento` — visor PDF: barra oscura con el nombre del archivo, paginador `‹ 1 / 8 ›`, `− 100% +`, descargar; hoja blanca renderizada.
- `imagen` — marco oscuro con la imagen contenida y botón expandir abajo a la derecha.

**Video terminado**: velo oscuro sobre el player con `SIGUIENTE LECCIÓN` (teal, uppercase,
letter-spacing), el título de la próxima, `icono Documento · Módulo 2`, un anillo de cuenta
regresiva con `5`, y los botones `▶ Ir ahora` (blanco) y `Cancelar` (outline).

## La brecha con el repo

| El diseño pide | Estado real |
|---|---|
| `Marcar como vista` | `completed_lessons` existe; cero endpoints de escritura |
| Comentarios | Inexistente en el front: ni modelo, ni DTO, ni servicio, ni componente |
| Tipo `documento` | `LessonPopulated.file.resource_type` es `'image' \| 'video' \| null`, y `LessonMapper` manda lo desconocido a `'image'` (`lesson.mapper.ts:44`) → un PDF rendería como `<img>` roto |
| `x/y vistas` por módulo | `completed_lessons` nunca se lee en el visor ni en el acordeón |
| Icono por tipo en el índice | `ModulePopulated.lessons[].content_type` llega siempre `null` (`module.response.ts:12-13`) |
| `Anterior` / `Siguiente lección` | No existe prev/next; sólo `GET lessons/next/:id_enrollment`, que resuelve el backend |

## Decisiones

- **Sí:** front completo contra contrato documentado, mismo criterio que las SPEC 10 y 13. Donde el
  backend no responda, el componente degrada sin romper. La alternativa —implementar sólo lo que el
  backend ya soporta— dejaba fuera la mitad del artboard y obligaba a volver a abrir la página entera
  después.
- **Sí:** el **documento se resuelve con un placeholder**, no con un visor PDF real. El marco oscuro
  con icono, nombre de archivo y botón Descargar/Abrir respeta la estética sin sumar `pdfjs-dist`.
  El `CLAUDE.md` pide no agregar dependencias sin preguntar, y un visor con paginador y zoom propios
  es una feature en sí misma, no un detalle de esta pantalla. Queda en deuda.
- **Sí:** se mantiene `video.js` y se le escribe skin propio. Hoy el skin viene de dos `<link>` a
  unpkg **dentro del template del componente**, con CSS v7 contra runtime v8, y el target `build` de
  `angular.json` no carga ningún CSS de video.js. O sea: el player depende de dos requests a una CDN
  para no verse roto. Reemplazarlo por `<video>` con controles a mano significaba reimplementar
  buffering, velocidad, subtítulos y pantalla completa.
- **Sí:** la ruta queda como está (`/enrollment/:id_enrollment[/lesson/:id_lesson]`). El
  `/learn/:courseId/:lessonId` del artboard es rótulo de maqueta; la clave de inscripción es lo que
  el backend necesita para resolver progreso y siguiente lección, y migrar obligaba a resolverla a
  partir del `courseId` en cada entrada.
- **Sí:** `Marcar como vista` **alterna**, y además se marca solo cuando termina el video. Para
  documento e imagen queda sólo manual: no hay evento de "terminado" que no sea inventado.
- **Sí:** el autoavance corre con cuenta regresiva de 5 s y `Cancelar`. Con
  `prefers-reduced-motion` el anillo no anima, pero el timer sigue: la preferencia es sobre
  movimiento, no sobre comportamiento.
- **Sí:** abajo de `lg` (1024 px) índice y comentarios dejan de ser columnas y pasan a panel
  deslizante sobre el contenido, **uno a la vez**. El artboard es sólo desktop; apilarlos en vertical
  dejaba el temario a tres pantallas de scroll.
- **Sí: sidebar nueva, no una variante de la existente.** `list-of-content` + `modules-accordion` los
  comparte `course-page` como temario pre-compra, con candados y duración. El índice del visor
  difiere en casi todo (barra de progreso, `x/y vistas`, círculo de estado, fila activa, sin
  candado), y meterle un `variant` convertía dos componentes chicos en uno con dos modos y un
  `EnrollmentState` inyectado que el caso pre-compra no debería tocar. Se crea
  `lesson/components/lesson-index/` y **no se toca** `list-of-content`.
- **Sí: `lesson-comment` es una feature propia**, no un modelo dentro de `lesson`. Lo decide el
  router del backend: `GET /teacher/pending → findPendingQuestions` es una bandeja de preguntas del
  panel de profesor, que no tiene nada que ver con el visor. Son dos consumidores en features
  distintas; con el servicio bajo `@lesson/`, el panel de profesor importaría internals de `lesson`.
  Se suma el alias `@lesson-comment/*`. El nombre con guión sigue el precedente de `teacher-request`.
  **Esto se aparta del plan original**, que lo ponía en `lesson/models/lesson-comment.model.ts`.
- **Sí:** prev/next se derivan **en el cliente** aplanando los módulos por `unit` y, dentro de cada
  módulo, por el orden del array `lessons` —que es el único orden que `ModulePopulated` expone—. De
  ahí sale también el `Lección N de M` del breadcrumb. Pedirle al backend un endpoint de "anterior"
  era un viaje más por cada click para un dato que ya está en memoria.
- **Sí:** la barra de progreso del índice se calcula como `completadas / total del temario`, **no**
  con `Enrollment.progress`. Así el porcentaje nunca discrepa de los tildes que se ven al lado, y se
  mueve en el acto al marcar. `progress` sigue siendo la verdad del servidor para las cards de la
  biblioteca.
- **Sí:** el update de progreso es optimista **sólo sobre `completed_lessons`**. `progress` espera la
  respuesta: el cliente no conoce el total real de lecciones del curso sin pedir todos los módulos, y
  dos fuentes del mismo porcentaje terminan discrepando.
- **No:** editar ni borrar comentarios en esta entrega, aunque el backend expone `PUT /:id`,
  `DELETE /:id` y manda `edited_at`. El artboard no muestra ninguna de las dos affordances. Queda en
  deuda.
- **No:** validación en runtime de lo que llega del backend. Vale el mismo criterio del resto del
  repo: el mapper normaliza, no valida.

## Contrato con el backend

### Comentarios — **verificado** (router y DTOs provistos)

Rutas relativas al punto de montaje del router de comentarios:

| Método | Ruta | Controller |
|---|---|---|
| GET | `/lesson/:id_lesson` | `findLessonQuestions` |
| POST | `/lesson/:id_lesson` | `createQuestion` |
| GET | `/:id/replies` | `findCommentReplies` |
| POST | `/:id/replies` | `replyToComment` |
| PUT | `/:id` | `updateComment` *(no se consume en esta spec)* |
| DELETE | `/:id` | `deleteComment` *(no se consume en esta spec)* |
| GET | `/teacher/pending` | `findPendingQuestions` *(panel de profesor, fuera de alcance)* |

```ts
interface LessonCommentResponseDto {
    id              : string,
    id_lesson       : string,
    id_course       : string,
    id_parent       : string | null,
    is_deleted      : boolean,
    content         : string | null,
    author          : CommentAuthorResponseDto | null,
    is_course_owner : boolean,
    replies_count   : number,
    has_owner_reply : boolean,
    created_at      : string,   // el backend lo declara Date; por el cable viaja ISO
    edited_at       : string | null,
}
interface CommentAuthorResponseDto {
    id : string, first_name : string, last_name : string,
    avatar_url : string | null, role : UserRole,
}
```

Tres cosas que esto impone sobre el diseño:

1. **Las respuestas no vienen anidadas.** Cada pregunta trae `replies_count`; el hilo se pide aparte
   con `GET /:id/replies` recién cuando el usuario lo despliega. El "Ver N respuestas" del artboard
   es, entonces, una request.
2. **Un comentario borrado puede seguir llegando**, y sólo cuando es una pregunta con respuestas:
   `is_deleted: true` con `content` y `author` en `null`. La UI no puede asumir que esos dos campos
   están.
3. **El badge `Profesor` sale de `is_course_owner`**, que resuelve el backend. No se deriva en el
   cliente comparando el autor contra el dueño del curso.

`has_owner_reply` no tiene lugar en el artboard. Se mapea igual —está en el contrato— pero no se
renderiza.

**Lo único no verificado** es el prefijo donde se monta el router. El servicio lo deja en una sola
constante (`lesson-comment.service.ts`), de modo que corregirlo es una línea. Tampoco está
confirmado si `findLessonQuestions` pagina: el mapper acepta las dos formas (`PaginationResponseDto`
o array plano, tratado como página única) para no romper con cualquiera de las dos.

### Progreso — **asumido**

```
PUT    /api/enrollments/:id_enrollment/lessons/:id_lesson/complete  → ApiResponse<EnrollmentResponseDto>
DELETE /api/enrollments/:id_enrollment/lessons/:id_lesson/complete  → ApiResponse<EnrollmentResponseDto>
```

Devuelven la inscripción entera con `progress` ya recalculado por el servidor. Mismo riesgo que el
DTO de la SPEC 10 y el de forgot/reset de la SPEC 13: el front se escribe contra esto y el backend
lo implementa después.

### Tipos de contenido — **cambio de contrato**

`resource_type` suma `'document'`, y `ModulePopulated.lessons[].content_type` suma `'image'` y pasa a
llegar no nulo. Mientras llegue `null`, el índice dice "Lección" con icono genérico y el visor cae en
el placeholder de documento en vez de pintar un `<img>` roto.

## Alcance

### Modelos y DTOs

- `lesson/models/lesson.model.ts` — declara `LessonContentType = 'video' | 'document' | 'image'`.
  `LessonPopulated.file.resource_type` pasa a `LessonContentType | null`.
- `lesson/models/lesson.response.ts` y `module/models/module.response.ts` — importan la unión del
  `.model` (`response → model`, nunca al revés).
- `module/models/module.model.ts` — `lessons[].content_type` pasa a `LessonContentType | null`.
- `auth/models/auth.model.ts` — extrae `UserRole` del inline de `User`, para que el autor del
  comentario lo tipe sin duplicar la unión.
- **Nuevos** `lesson-comment/models/lesson-comment.model.ts` y `lesson-comment.response.ts`.

**Daño colateral de ensanchar la unión.** Agregar `'document'` rompe la compilación en el formulario
de autor, que es el otro lado de la misma feature:

```
TS2345: Type '"document"' is not assignable to type '"image" | "video" | null'.
  lesson/state/lesson-form/lesson-form-state.ts:94
```

`typeMedia` está declarado `'image' | 'video' | null` tres veces (`lesson-form-state.ts:23`, `:74`,
`:94`) y se consume en dos templates con `typeMedia() === 'image'`
(`form-lesson.component.html:42`, `slider-content-manager.component.html:87`). Las tres
declaraciones pasan a `LessonContentType | null`; los dos templates no cambian, porque comparan
contra `'image'` y esa rama sigue existiendo.

**`'document'` entra mockeado, a propósito.** Hoy no existe de punta a punta: el backend no lo manda
y el formulario de autor no ofrece subirlo. Se decide igual meterlo en la unión y dejar su rama
escrita en el visor —con el placeholder— en vez de esperar al backend. El motivo es que la
alternativa, una unión de dos valores, obliga a volver a tocar modelo, DTO, mapper, índice y visor
el día que el documento exista; dejar la rama preparada convierte eso en "el backend empieza a
mandar `'document'`" y nada más.

Consecuencia honesta: **la rama de documento no se puede verificar contra el backend real** en esta
entrega. Se prueba forzando el `resource_type` a mano. El visor la trata como el estado al que
también cae un `content_type` nulo o desconocido, así que la ruta de código sí se ejercita.

Darle UI de carga de documentos al autor es su propia spec. Queda en deuda.

### Mappers

- `lesson.mapper.ts` — se va el `?? 'image'`. Un tipo desconocido resuelve a `null`.
- **Nuevo** `lesson-comment.mapper.ts`, con `LessonCommentPage` para el listado paginado.
- `module.mapper.ts` — sin cambios: su `?? null` ya es passthrough una vez ancha la unión.

### Servicios

- `enrollment.service.ts` — `markLessonAsCompleted` / `unmarkLessonAsCompleted`.
- **Nuevo** `lesson-comment/services/lesson-comment.service.ts`.
- `lesson.service.ts` — los cuatro `catchError` leían `error.errorMessage` sin guarda: un 500 sin
  body JSON tiraba `Cannot read properties of undefined` y se comía el error original. Pasan al
  `handleError` con `?.` de `EnrollmentService`. Se van tres `console.log`.

### Estado

- `enrollment-state.ts` — `toggleLessonCompleted`, `markLessonCompleted`, `isLessonCompleted`,
  `isUpdatingProgress`, con optimista y rollback contra el valor previo capturado.
- **Nuevo** `lesson-comment/state/lesson-comment-state.ts`. No usa `rxResource`: el panel **acumula**
  páginas y un resource re-emite reemplazando.

### Componentes

| Nuevo | Dónde | Responsabilidad |
|---|---|---|
| `lesson-index` | `lesson/components/` | Sidebar y su píldora colapsada |
| `lesson-media` | `lesson/components/` | Switch por `LessonContentType` |
| `lesson-next-overlay` | `lesson/components/` | Velo de fin de video, anillo, `Ir ahora` / `Cancelar` |
| `lesson-comments-panel` | `lesson-comment/components/` | Cabecera, composer, lista, "Ver más" |
| `lesson-comment-thread` | `lesson-comment/components/` | Un hilo con sus respuestas |

El bloque de meta (breadcrumb, título, acciones, descripción, prev/next) queda en la plantilla de la
página: es de un solo uso.

### Página

`lesson-viewer-page.component.{ts,html,scss}` reescrita. Señales `isIndexOpen` / `isCommentsOpen`
(la del índice persistida en `localStorage`), `computed` para la lista aplanada, `prevLesson`,
`nextLesson` y el `Lección N de M`. Se arregla el `this.id_enrollment()!` de `:49`: con el param
ausente escribe `undefined` en la señal, que el estado trata como "no pidas nada"
(`enrollment-state.ts:16-18`), y la página queda en blanco sin error ni loader.

### Player

- Se van los dos `<link>` a unpkg y la clase `vjs-theme-city` del template.
- `angular.json` (target **build**) suma `node_modules/video.js/dist/video-js.css`.
- Skin propio en `vjs-player.component.scss` con tokens de `@variables`. Ojo: el componente usa
  `ViewEncapsulation.None`, así que sus estilos son globales.
- El input `options` se ensancha (`poster`, `playbackRates`) y se agregan los outputs `ended` y
  `timeupdate`. Se va el `console.log('onPlayerReady')`.

### Arreglo que desbloquea los tests

El target **test** de `angular.json` referencia
`node_modules/@videojs/themes/dist/fantasy/index.css`, y `@videojs/themes` no está ni en
`package.json` ni en `node_modules`. Con esa entrada **`ng test` no compila nada**. Se elimina: sin
eso no hay forma de correr un solo spec de lo que esta spec agrega. Los 8 specs rotos que documenta
el `CLAUDE.md` siguen rotos; no son de esta spec.

## Relación con la SPEC 17

La SPEC 17 está en **Borrador** y sin implementar (no existe ningún `*.request.ts`). Esta spec cierra
dos de sus ítems porque le quedaban en el camino, y conviene que quede dicho para que no parezca que
la 17 se implementó sola:

- Declara `LessonContentType` en `lesson/models/lesson.model.ts`, con el nombre y la ubicación que la
  17 ya había decidido («la unión vive en el modelo de la feature dueña del concepto, no de la que la
  usa»).
- Borra el `?? 'image'` de `lesson.mapper.ts`, que el checklist de la 17 pide explícitamente.

Todo el resto de la 17 queda intacto.

## Fuera de alcance

- Visor PDF real.
- Que el tipo `documento` funcione de punta a punta: ni el backend lo manda ni el autor puede
  subirlo. Acá sólo queda la rama del visor, mockeada.
- Editar y borrar comentarios.
- La bandeja `/teacher/pending` del panel de profesor.
- Modo oscuro (el knob `aspecto` del artboard tiene `oscuro`; acá sólo se implementa `claro`).
- Los 8 specs preexistentes que no compilan.
- `duration_minutes`, que el backend sigue sin mandar.
- `totalLessons` y `nextLessonTitle` mockeados en `library-item.util.ts:38,46`.

## Verificación

1. `npm run build` compila con `strict` + `strictTemplates`, y ninguna hoja de componente pasa los
   8 kB de error.
2. `npx ng test --watch=false --browsers=ChromeHeadless` **compila** (hoy ni eso).
3. Con backend en `localhost:4201`:
   - `/enrollment/:id` sin `id_lesson` resuelve la siguiente lección y la muestra con título,
     descripción y breadcrumb.
   - El índice abre y cierra; el estado sobrevive a un reload.
   - Click en una lección del índice navega y mueve la fila activa.
   - `Marcar como vista` pone el tilde, sube el `x/y vistas` del módulo y avanza la barra. Click de
     nuevo revierte.
   - `Anterior` / `Siguiente lección` cruzan módulos; `Anterior` deshabilitado en la primera y
     `Siguiente` en la última.
   - Al terminar un video aparece el overlay; `Cancelar` corta el timer, `Ir ahora` navega. Con
     `prefers-reduced-motion` el anillo no anima.
   - Comentarios: publicar, responder, desplegar y plegar respuestas, "Ver más comentarios". Un
     comentario con `is_deleted` se renderiza como hilo borrado sin romper.
   - El tipo `documento` **no** se verifica acá: el backend no lo manda. Se fuerza el
     `resource_type` a mano y se comprueba que caiga en el placeholder, igual que un tipo nulo o
     desconocido.
4. Con el backend apagado la página carga, el media muestra su error y los paneles degradan: sin
   pantalla en blanco ni excepción en consola.
5. A 1280 px, tres columnas. Abajo de 1024 px, índice y comentarios son overlay y sólo uno abierto a
   la vez. A 390 px no hay scroll horizontal.
