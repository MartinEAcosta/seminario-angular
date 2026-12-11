# SPEC 21 — Alinear los DTO con lo que el backend realmente manda

> **Status:** Implementado
> **Depends on:** SPEC 15 (los nueve `*.response.ts` por feature), SPEC 17 (de donde sale el punto D de esta spec: la 17 queda con el movimiento mecánico y esta se queda con la alineación de contrato), SPEC 19 (sufijo `*.model.ts`)
> **Date:** 2026-12-09
> **Objective:** Cerrar cada campo donde el DTO del frontend y la defensa `??` del mapper se contradicen, resolviéndolo **contra el código fuente del backend** en vez de contra una respuesta logueada, y dejar cada campo o requerido-sin-defensa u opcional-con-defensa, nunca las dos cosas.

## Por qué existe esta spec

La SPEC 15 separó el contrato entrante en nueve `*.response.ts`. Al quedar los DTO a la vista apareció un
patrón repetido: **un mapper que aplica `??` sobre un campo que su propio DTO declara requerido y no-null**.
En cada caso o el tipo miente o la defensa sobra, y nada en el repo frontend decide cuál.

La SPEC 17 recogió ese patrón en su punto D y planeó resolverlo así: *levantar el backend, loguear las
respuestas crudas de seis endpoints y comprobar campo por campo*. Ese plan tiene tres problemas:

1. **Depende de que el backend levante.** Era el único paso de la 17 con un riesgo propio en su tabla de
   riesgos, y si no corría, la mitad de la tabla quedaba sin resolver.
2. **Sólo muestra el camino felíz.** Una respuesta logueada dice qué devolvió *esa* request. No dice si el
   campo puede venir `null` en otra rama ni bajo qué condición — que es exactamente la pregunta.
3. **En la práctica se estaba resolviendo adivinando.** Dos afirmaciones del borrador de la 17 sobre el
   comportamiento del backend resultaron falsas al verificarlas (ver "Correcciones a la SPEC 17").

El backend es un repo hermano y está en disco. Leer su fuente responde las mismas preguntas de forma
**determinística y exhaustiva**, incluyendo las ramas que un pase manual no toca, y no necesita que el
servidor corra. Esta spec es el resultado de hacer eso.

Hay precedente dentro del propio repo: `mappers/order.mapper.ts:7-8` ya cita
`OrderMapper.fromMercadoPagoResponseToGatewayResult` "en el repo del back". La verificación cruzada ya se
había hecho una vez a mano; esta spec la vuelve el procedimiento.

## De dónde salen las respuestas

Todas las citas de la columna "Qué manda el backend" son del repo `udemix-backend`, hermano de este en
`AprendiendoAngularSeminario/` (clean/hexagonal, TypeScript, con su propio `CLAUDE.md` y `specs/01..13`), en
el estado `1e64265`.

Ojo con el homónimo: `~/Desktop/Personal/seminario-angular-backend` existe pero está abandonado (último
commit 2025-07-16, *"previo a implementación clean architecture"*). **No es la fuente.** Ver la sección
"Backend" del `CLAUDE.md` de este repo para el procedimiento de consulta.

## Correcciones a la SPEC 17

Dos filas que la 17 había dado por cerradas quedaron mal, las dos por inferir en vez de leer. Esta spec las
reemplaza:

1. **`capacity` nunca llega como `null`.** La 17 lo pasaba a `?: number | null`. El backend convierte el
   `null` de Mongo a `undefined` antes de construir la entidad (`course.mapper.ts:18`,
   `capacity: courseDoc.capacity ?? undefined`) y `CourseEntity.capacity ?: number` no admite `null`
   (`course.entity.ts:13,29,58`), así que `JSON.stringify` **omite la clave**. La declaración que ya tiene
   el frontend (`capacity ?: number`) **era correcta**, y el `?? null` del mapper es **necesario**: es lo
   único que traduce clave-ausente a `null`.
2. **`file.resource_type` sí puede valer `null`.** La 17 concluyó "el backend lo manda siempre, el campo
   queda requerido y se borra la defensa". Eso es cierto de la **clave**, no del **valor**: cuando la
   lección no tiene archivo, el mapper del backend devuelve
   `{ id: null, url: null, resource_type: null, extension: null }` (`lesson.mapper.ts:19-37`). El campo
   queda **requerido y nullable**, y el `?? 'image'` se reemplaza por una copia directa — sigue estando mal,
   pero porque inventa `'image'` para una lección sin archivo, no porque sea redundante.

## Correcciones surgidas de la implementación

Lo que esta spec afirmaba y la implementación encontró distinto. Mismo criterio que arriba: cada fila se
resolvió leyendo el fuente, y lo que cambió está acá en vez de quedar sólo en el diff.

1. **`tsc --noEmit` no chequea templates.** El paso 1 y el cierre del plan decían que ahí aparecen los
   errores de `strictTemplates` de los consumidores de `owner`. No aparecen: `tsc` sólo mira `.ts` y el
   chequeo de templates lo hace el compilador de Angular. Con `tsc` daba **1** error; con
   `ng build --configuration development`, **7**. La verificación por paso fue `ng build`.
2. **`LessonContentType` tenía cinco usos, no siete.** La tabla del Scope B listaba `module.response.ts:22`
   como importador: no lo era, ahí la unión estaba inline y con dos valores
   (`'video' | 'document' | null`). `lesson.response.ts:29` tampoco lo usaba.
3. **`CoursePopulatedResponseDto` necesitaba `id_owner`.** El Scope D no decía de dónde sale `id_owner`
   cuando `owner` es `null`, y el mapper lo derivaba de `response.owner.id`. El backend lo manda en la raíz
   —su DTO hereda del plano (`course.responses.ts:26,28`) y el mapper spreadea el shape completo
   (`course.mapper.ts:16,27`)— y el `$project` del `$lookup` recorta el sub-documento de `users`, no el
   curso (`course-datasource-impl.ts:21-24`). Verificado además en vivo contra `GET /api/courses`. Se
   agregó al DTO y el mapper lo copia directo.
4. **`GET courses/detailed/:id` ya estaba arreglado.** El hallazgo 1 de "Rutas que el frontend llama y el
   backend no expone" quedó obsoleto: `CoursePage` llama `getCoursePopulatedById`, que pega a
   `courses/:id`. Sobrevivían dos comentarios nombrando la ruta muerta; se corrigieron (Scope C).
5. **El cast de `file-control-change.ts:76` no podía producir un valor fuera de la unión.** La spec temía
   que un `audio/*` lo lograra; la guarda de `:61-64` ya lo rechazaba antes, porque las dos reglas angostan
   a image/video (`allowed-media-type.ts:9-17`). Lo frágil no era el cast sino que su seguridad dependía de
   la implementación de esas reglas, con `isAllowedType` abierto a una más permisiva. Se reemplazó por
   `resourceTypeOf`, que devuelve `'image' | 'video' | null` y hace rechazar en vez de afirmar; eso dejó
   redundante la guarda duplicada de `form-lesson.component.ts:70`, que también se fue.
6. **La deuda del `populate` desigual quedó cerrada durante la implementación.** `extension` sigue opcional,
   pero ya no por la proyección —`lesson-datasource-impl.ts:67` ahora la pide también en el listado por
   curso— sino porque no es `required` en el schema y el mapper la copia sin `?? null`.
7. **`file` de la lección pasó a `{ ... } | null`.** La spec lo tipaba siempre presente con los cuatro
   campos en `null`. El backend se cambió durante la implementación para devolver `null` directamente
   (`lesson.mapper.ts:23-31`), así que "no hay archivo" es un estado y no cuatro nulls paralelos.
8. **`User.id_file` quedó `?: string | null`, no `?: string`.** Falta de dos maneras: la clave está ausente
   en registro —no hay paso de avatar, así que no hay archivo que referenciar
   (`register-user.ts:47-57`)— y es `null` en el resto, que spreadean la entidad
   (`user.entity.ts:38`, cambiado durante la implementación de `?? ''` a `?? null`).

### Fuera de scope que hubo que tocar para cerrar

- **`lesson-form-state.ts` no compilaba** desde `39f100d`: `setMediaFile` escribía en `this.mediaFile`,
  señal que no existe. Cero llamadores — el `File` vive en el control `media` del form. Se borró el método.
- **`npm run build` fallaba** por el budget `anyComponentStyle` de
  `user-profile-page.component.scss` (9.91 kB contra 8 kB). Preexistente, no causado por esta spec. Se
  resolvió recuperando el enfoque de **`f13b4c5`** —un commit que vive sólo en
  `origin/spec-17-dtos-de-salida-y-limpieza-de-contrato` y nunca llegó a `main`—: partir el stylesheet del
  componente en dos y sumar la tercera entrada a `styleUrls`. No se pudo cherry-pickear (su `.scss` es del
  19/11 y el archivo creció después), así que se portó el enfoque sobre el contenido actual. Quedó en
  6.06 kB + una hoja nueva bajo 4 kB. Aparte se sacaron 780 bytes de redundancia real, entre ellos seis
  selectores `.input-password` que no existen en ese template.

## Scope

### A. Opcionalidad y nullability, campo por campo

Cada fila queda **o requerida sin defensa, o opcional/nullable con defensa**. Ningún campo conserva las dos
cosas.

#### A.1 — Las filas que venían del punto D de la SPEC 17

| Campo | Qué manda el backend | Qué se escribe en el frontend |
| --- | --- | --- |
| `spots_remaining` | **Siempre presente**, `number \| null`. Derivado en lectura, nunca persistido: `calculateSpotsRemaining` devuelve `null` si y sólo si `capacity` es `null`/`undefined` (`course.entity.ts:31,41-44,60`, `course.responses.ts:14`, y el `specs/03` del backend) | `spots_remaining : number \| null` **requerido** en los dos DTO. Hoy es requerido-no-nullable en `course.response.ts:17` y `?: number \| null` en `:40`: se igualan. Los dos `?? null` de `course.mapper.ts:36,59` **se borran** |
| `capacity` | **Clave ausente** cuando el curso no tiene cupo finito; nunca `null` literal (`course.mapper.ts:18`, `course.entity.ts:13,29,58`). Schema `default: null, min: 0` | `capacity ?: number` en los dos DTO — **ya es correcto, no se toca**. Los dos `?? null` de `course.mapper.ts:35,58` **se quedan** |
| `lessons` de module | **Siempre array**, nunca `null` ni ausente. La variante populated tiene su propio `\|\| []` (`module.mapper.ts:11`, `:21-25`) | Tipo correcto. Los `?? []` de `module.mapper.ts:12,36` **se borran** |
| `items` del paginado | **Siempre array**, incluso vacío. `next`/`prev` son `string \| null` con la clave siempre presente (`pagination-response.ts:35-43`) | Tipo correcto. El `?? []` de `pagination.mapper.ts:19` **se borra** |
| `file.id` de lesson populated | Clave **siempre presente**; `null` cuando la lección no tiene archivo (`lesson.mapper.ts:19-37`) | `id : string \| null` requerido-nullable. El `?? null` de `lesson.mapper.ts:42` queda redundante: **se borra** |
| `file.url` | Clave presente con valor `null` si no hay archivo. **Con** archivo puede quedar ausente: `url` no es `required` en el schema y el mapper del backend no le pone `?? null` (`file.model.ts:25-27`, `lesson.mapper.ts:22`) | `url ?: string \| null`. El `?? null` de `lesson.mapper.ts:43` **se queda** |
| `file.extension` | **Ausente en el listado por curso**: el `populate` proyecta sólo `'_id url resource_type'` (`lesson-datasource-impl.ts:65-70`), mientras `GET /lessons/populated/:id` sí la pide (`:79-85`) | `extension ?: string \| null`. El `?? null` de `lesson.mapper.ts:45` **se queda**. El motivo es una proyección incompleta del backend, no un campo opcional de diseño: queda anotado como deuda de allá |
| `file.resource_type` | Clave **siempre presente**, valor `'image' \| 'video' \| null` — el backend ya normaliza a `null` con su propio `?? null` (`lesson.mapper.ts:23`, `lesson.response.dto.ts:24-29`) | `resource_type : ResourceValidTypes \| null`, requerido-nullable. Hoy es `LessonContentType`, que el Scope B reubica a `file`. El **`?? 'image'` de `lesson.mapper.ts:44` se reemplaza por copia directa**; que la unión admita `'document'` es más ancho que la realidad, también Scope B |
| `user` y `token` de `AuthResponse` | **Siempre los dos juntos** en el camino felíz. `PUT /auth/password/` además **rota el token** (`update-password.ts:30-45`). Donde faltan es en el camino de error, que ya viene con status 4xx/5xx (`handler-responses.ts:8-21,30-36`) | **Quedan requeridos.** La guarda de `auth.service.ts:100` se queda como defensa ante respuesta de error, pero su comentario (`:97-99`) afirma que el endpoint "puede contestar sin ellos" en éxito, y eso es falso: se reescribe (ver Scope C) |

#### A.2 — Filas nuevas: tipos del frontend que mienten y la 17 no listaba

| Campo | Qué manda el backend | Qué se escribe en el frontend |
| --- | --- | --- |
| `CoursePopulatedResponseDto.owner` | El objeto **entero puede ser `null`**, cuando el usuario referenciado ya no existe: el `$unwind` usa `preserveNullAndEmptyArrays: true` a propósito (`course-datasource-impl.ts:27`, `course.mapper.ts:26-36`, más los comentarios de `course.model.ts:25` y `course.entity.ts:36`) | `owner : { ... } \| null`. Ver Scope D: hoy `CourseMapper.mapResponseToCoursePopulated` lee `response.owner.id` sin guarda |
| `owner.avatar_url` | `string \| null`, clave siempre presente (`course.mapper.ts:33-34`) | `avatar_url : string \| null` requerido-nullable (hoy `?: string \| null` en `course.response.ts:35`) |
| `owner`, campos | Exactamente `id`, `first_name`, `last_name`, `avatar_url`: el `$project` pide esos tres más el `_id` implícito (`course-datasource-impl.ts:20-24`). **No manda `email`, `username` ni `bio`** | El DTO ya coincide. Se confirma y no se toca |
| `User.avatar_url` | `string \| null` (`user.entity.ts:41`, `this.avatar_url = avatar_url ?? null`). Es **derivado, nunca persistido**: `UserModel` guarda sólo `id_file` y cada lectura hace `.populate('id_file')` para hidratarlo del `File.url` | `avatar_url : string \| null`. Hoy `auth.model.ts:17` lo declara `string` requerido no-nullable: **miente** |
| `User.id_file` | Normalizado a `''`, nunca `null` (`user.entity.ts:40`). **Pero `POST /auth/register` lo omite por completo**: construye el objeto a mano sin ese campo (`register-user.ts:47-58`) | `id_file ?: string` |
| `FileResponseDto.url`, `.extension`, `.resource_type` | Ninguno es `required` en el schema, y `GET /file/:id` **no** aplica `?? null`: si faltan en el documento, la clave desaparece (`file.model.ts:25-27,41-48`, `file.entity.ts:41-55`, `file.mapper.ts:5-15`) | Los tres a `?: ...` en `file/models/file.response.ts`. `id`, `public_id`, `folder` y `size` sí son siempre presentes (`size` además validado en `file.entity.ts:44`) |
| `LessonResponseDto.id_file` | Clave **ausente** si la lección no tiene archivo, nunca `null` (`lesson.mapper.ts:10`; en el schema no es `required`, `lesson.model.ts:34-37`) | `id_file ?: string` (hoy requerido en `lesson.response.ts:13`) |
| `LessonResponseDto.id` | **Siempre presente**, en los dos mappers, directo de `_id` (`lesson.mapper.ts:8,21`) | Pasa a **requerido**, y se borra el TODO de `lesson.response.ts:7-10`. Cierra la deuda 15.1, que la 17 había dejado explícitamente afuera |
| `ErrorResponse` | Un `CustomError` manda `{ok:false, status, error}`; la rama de excepción no prevista manda **sólo `{error}`** (`handler-responses.ts:8-20`) | `ok ?: boolean` / `status ?: number` — **ya es correcto** (lo dejó así la SPEC 16). Se confirma |
| Sobre de auth | `handleAuthSuccess` responde `{ok, user, token}` **en la raíz, sin clave `data`** (`handler-responses.ts:30-36`). `POST /auth/login/google` agrega además `provider: 'google'` | `AuthResponse` plano — **ya es correcto**. Se confirma, y se anota que `provider` llega y el frontend lo ignora |

### B. El ancho de las uniones de `resource_type`

**Lo que el backend puede mandar en `resource_type` es `'image'` o `'video'`, y nada más.** Tres capas
independientes lo garantizan:

- El schema de Mongo restringe el campo con `enum: ["image", "video"]` (`file.model.ts:45-48`), así que un
  documento con otro valor no se puede persistir.
- `UploadFileDto.create` rechaza con 400 cualquier mimetype cuyo prefijo no sea `image` o `video`
  (`file.dto.ts:31-34`), así que no hay camino de subida que produzca otra cosa. No se aceptan documentos ni
  PDF.
- El valor sale de un eco: el adapter manda `resource_type: file.type` como **entrada** de la subida y copia
  `result.resource_type` de la respuesta (`cloudinary.adapter.ts:20,47-56`). `'auto'` en la API de Cloudinary
  es un valor de entrada para que detecte el tipo, y acá ni se usa como entrada.

Del lado del frontend, ese mismo campo lo tipan hoy **dos uniones distintas según por qué endpoint llegue**,
las dos más anchas que la realidad:

| Unión | Dónde vive | Valores | Qué tipa |
| --- | --- | --- | --- |
| `LessonContentType` | `lesson/models/lesson.model.ts:1` | `'video' \| 'document' \| 'image'` | `LessonPopulated.file.resource_type` (`:23`), `LessonPopulatedResponseDto.file.resource_type`, `ModulePopulated.lessons[].content_type` (`module.model.ts:26`), `lesson-form-state.typeMedia` (`:35,107`) |
| `ResourceValidTypes` | `file/models/file.model.ts:1` | `'image' \| 'video' \| 'raw' \| 'auto'` | `SelectedFile.mediaType` (`:8`), `UploadedFile.resource_type` (`:18`), `FileResponseDto.resource_type` (`file.response.ts:13`) |

#### La decisión: **una sola unión de tres valores, y vive en `file`**

```ts
// file/models/file.model.ts
export type ResourceValidTypes = 'image' | 'video' | 'document';
```

`resource_type` es un campo **del archivo**, no de la lección — de ahí el nombre. Así que la unión se queda
en `file`, que es la feature dueña del concepto, y `lesson` y `module` la importan. Eso también mantiene la
dirección de dependencia que ya existe en el repo (`lesson` importa de `@file/utils/file-control-change` en
`form-lesson.component.ts:13`), en vez de invertirla.

Respecto de hoy: se le **saca** `'raw'` y `'auto'` —inalcanzables, ver arriba— y se le **agrega**
`'document'`, para que la misma unión pueda tipar `content_type`. Queda una, de tres valores.

**`LessonContentType` desaparece.** La unificación de `39f100d` la declaró en `lesson/models/lesson.model.ts:1`
y es la pieza que esta spec reubica: el nombre y el archivo cambian, la idea de "una sola unión" se mantiene.

| Archivo | Hoy | Queda |
| --- | --- | --- |
| `file/models/file.model.ts:1` | `ResourceValidTypes = 'image' \| 'video' \| 'raw' \| 'auto'` | `= 'image' \| 'video' \| 'document'` |
| `file/models/file.model.ts:8,18` | `SelectedFile.mediaType`, `UploadedFile.resource_type` | sin cambios: ya usan el tipo |
| `file/models/file.response.ts:4,13` | ya importa y usa `ResourceValidTypes` | igual; el campo además pasa a opcional (Scope A.2) |
| `lesson/models/lesson.model.ts:1` | `export type LessonContentType = ...` | **borrado**; el archivo importa `ResourceValidTypes` de `@file/models/file.model` |
| `lesson/models/lesson.model.ts:23`, `lesson.response.ts:29` | `LessonContentType \| null` | `ResourceValidTypes \| null` |
| `module/models/module.model.ts:1,26`, `module.response.ts:22` | importa `LessonContentType` de `@lesson/*` | importa `ResourceValidTypes` de `@file/*` |
| `lesson/state/lesson-form/lesson-form-state.ts:3,35,107` | `LessonContentType \| null` | `ResourceValidTypes \| null` |

**Lo que se acepta a cambio de la simplificación**, escrito acá para que no se lea como un descuido: la unión
es más ancha que el contrato en los dos campos que tipa. `'document'` el backend no lo puede mandar —ni como
`resource_type` (enum de Mongo + validación de mimetype) ni como `content_type` (que no existe allá en
ninguna capa)— y `content_type`, cuando exista, no va a traer `'image'`. Es deliberado: el día que el backend
acepte documentos el tipo ya está. La consecuencia es que **ningún consumidor puede usar la unión para
decidir exhaustivamente**: un `switch` sobre ella tiene ramas que hoy no ocurren, y eso no es un bug.

Sigue haciendo falta revisar **a mano** `file/utils/file-control-change.ts:76`:
`file.type.split('/')[0] as ResourceValidTypes`. Es un `as` sin verificación — un `audio/*` produce un valor
fuera de la unión y **no falla en compilación**, así que el build no avisa. El backend igual rechazaría esa
subida con 400, pero el tipo del frontend estaría mintiendo hasta ese punto. Ojo con un efecto del cambio:
antes `'application/pdf'` tampoco matcheaba (`'application'` no está en la unión) y ahora **sigue sin
matchear**, porque el valor del cast es el prefijo del mimetype (`'application'`), no `'document'`. Si se
quiere que un PDF produzca `'document'`, hace falta un mapeo explícito, no el `split('/')[0]`.

### C. Los comentarios que afirman cosas falsas se corrigen

Un comentario que explica una defensa es parte del contrato documentado. Dos están mal:

- `auth/services/auth.service.ts:97-99` dice que `PUT auth/password/` "puede contestar sin ellos". En éxito
  manda siempre `user` y `token`, y además rota el token (`update-password.ts:30-45`). La guarda se queda —
  protege del camino de error — pero el comentario pasa a decir eso.
- `mappers/lesson.mapper.ts:44`, el `?? 'image'`: desaparece con la copia directa del Scope A.1, y con él la
  afirmación implícita de que el backend podría no mandar el campo.

### D. `owner` nullable, con la guarda que falta

`CourseMapper.mapResponseToCoursePopulated` (`course.mapper.ts:40-61`) lee `response.owner.id`,
`response.owner.first_name`, `response.owner.last_name` y `response.owner.avatar_url` sin ninguna guarda.
Con `owner: null` — curso cuyo profesor fue borrado — eso tira un `TypeError` en runtime.

`CoursePopulated.owner` del modelo interno (`course.model.ts:16-23`) pasa a `| null`, y el mapper devuelve
`owner: null` tal cual en vez de construir el objeto. Los consumidores que leen `course().owner`
(`course-instructor`, `course-hero`) quedan obligados por `strictTemplates` a decidir qué muestran: eso es el
trabajo, no un accidente.

### Out of scope

- **Las tres rutas que el frontend llama y el backend no tiene.** Se documentan abajo con su cita y no se
  tocan. Son correcciones funcionales, no de tipos, y cada una merece su propia decisión.
- **`balance`.** El backend manda un `balance: number` en login, update-user, update-password, set-password y
  renew (porque spreadean la entidad completa), y **no** en register (`register-user.ts:47-58`). El frontend
  no lo modela. **ignorarlo**.
- **`OrderResponseDto.id_courses`**, que `order.mapper.ts:31` defiende con `?? []` sobre un `string[]`
  requerido, y `id_payment`, con un `?? null` redundante sobre un campo ya `string | null`. **No
  verificados**: la lectura del backend no cubrió `orders`/`payments`. Quedan anotados, sin tocar.
- **`min_length` / `max_length` de `IdentificationTypeResponseDto`** tipados `string` donde MercadoPago
  documenta número (deuda 15.1). Tampoco verificado.
- **`confirmEmailVerification` tipado `post<AuthResponse>`** (`auth.service.ts:121`) cuando
  `POST /auth/validate-email/:token` responde `{ok, data:{verified:boolean}}` por `handleSuccess`
  (`email-controller.ts:43`). Es un tipo equivocado, pero el método ignora el body (`map(() => undefined)`),
  así que no produce bug. Se anota.
- **`content_type` y `duration_minutes` de las lecciones anidadas en module.** No existen en **ninguna capa**
  del backend: la lección anidada es sólo `{ id, title, lesson_number }` (`module.response.dto.ts:11-22`,
  `module.mapper.ts:21-25`) y un grep de ambos términos sobre todo `src/` del backend da cero resultados. Los
  dos campos del frontend son permanentemente `null`. No se borran — la UI de la SPEC 11 los consume y
  `computeModuleStats` ya trata el `null` como "no hay dato" — pero hay que saber que `content_type` tipa un
  campo **sin dato detrás**, y que por eso la unión del Scope B lleva un `'document'` que nadie va a mandar.
- **Validación en runtime** (zod, valibot, guards a mano). Mismo criterio que la 17: el repo no tiene
  librería de validación y agregar una es una decisión de stack.
- **Tests.** `ng test` no compila en este repo desde antes (`angular.json` referencia `@videojs/themes`, que
  no está instalado). La verificación es `tsc --noEmit` por paso y `npm run build` al final.

## Rutas que el frontend llama y el backend no expone

Hallazgo de esta spec, **fuera de su scope**. Las tres salen de leer los routers del backend.

1. **`GET courses/detailed/:id` no existe.** El router de course tiene sólo `GET /`, `/bulk`,
   `/:id_course/curriculum` y `/:id` (`course-routes.ts:16-68`). Lo consume `CourseService.getDetailedById`,
   que es uno de los dos `rxResource` de `CoursePage`: **la página de detalle de curso pega a un 404**.

   Dato que importa para arreglarlo: `GET /courses/:id` **ya devuelve el owner** — el use-case
   `FindCourseById` llama `findCourseWithOwnerById`, no al método plano (`find-course-by-id.ts:19`) — y
   `GET /courses` devuelve **el mismo shape, también con owner**. O sea que el `CourseResponseDto` plano de
   este repo corresponde únicamente a `GET /courses/bulk`, y los dos mappers de curso están repartidos al
   revés de lo que el backend ofrece.
2. **`POST teacher-requests/` no existe.** `routes.ts:19-28` monta `auth`, `categories`, `courses`,
   `enrollments`, `file`, `lessons`, `modules`, `payments`, `orders` y `comments`. No hay nada de
   teacher-request: existe el andamiaje de dominio (modelo Mongoose, entidad, datasource, repository y tres
   DTOs) pero **ningún controlador ni ruta**. Y cuando se implemente, el DTO ya escrito espera
   **snake_case**: `category_ids`, `about_you`, `experience_level`, `course_title`, `course_summary`,
   `portfolio_url` (`create-teacher-request.dto.ts:6-14,17`), mientras este repo manda camelCase. Lo que sí
   coincide son los valores: `experience_level` admite `none|informal|teacher`
   (`teacher-request.entity.ts:2,10-11`), `status` es `pending|approved|rejected` (`:1`), y `portfolio_url`
   se normaliza a `null` cuando viene vacío (`:46-50`), igual que la omisión que hace el formulario.
3. **Los dos endpoints de file que el frontend deletrea mal.** `GET file/get/:public_id` no existe: la única
   lectura individual es `GET /file/:id`, y `:id` es el `_id` de Mongo, no el `public_id` de Cloudinary
   (`file-routes.ts:44-50`, `file-datasource-impl.ts:55-60`). Y el borrado espera **dos segmentos**,
   `DELETE /api/file/:folder/:id_entity`, no `DELETE /file/:id` — así que `FileService.deleteFile`, que tiene
   un llamador real en `auth/pages/user-profile-page/user-profile-page.component.ts:103`, tampoco matchea.
   `deleteCourseThumbnail` sí coincide, y los dos devuelven `{ok:true, data:boolean}`
   (`file-controller.ts:89-93,105-108`).

## Implementation plan

1. **Course** (`course.response.ts`, `course.model.ts`, `course.mapper.ts`): igualar `spots_remaining` a
   `number | null` requerido en los dos DTO y borrar sus dos `?? null`; dejar `capacity` y sus dos `?? null`
   como están; `owner` a `| null` en el DTO y en `CoursePopulated`, con la guarda del Scope D;
   `owner.avatar_url` a requerido-nullable. `npx tsc -p tsconfig.app.json --noEmit` al cerrar: acá aparecen
   los errores de `strictTemplates` de los consumidores de `owner`, que son parte del paso.
2. **Module y pagination** (`module.mapper.ts`, `pagination.mapper.ts`): borrar los tres `?? []`. Sin cambio
   de tipos — los DTO ya eran correctos.
3. **Lesson** (`lesson.response.ts`, `lesson.mapper.ts`): `file.id` y `file.resource_type` a
   requerido-nullable sin defensa; `file.url` y `file.extension` a `?: ... | null` conservando su `?? null`;
   `?? 'image'` por copia directa; `id` a requerido y borrar su TODO; `id_file` a opcional.
4. **File y la unión única** (Scope B). En `file/models/file.model.ts:1`, `ResourceValidTypes` pasa a
   `'image' | 'video' | 'document'`. Borrar `LessonContentType` de `lesson.model.ts:1` y reapuntar sus siete
   usos a `ResourceValidTypes` importado de `@file/models/file.model`: `lesson.model.ts:23`,
   `lesson.response.ts:29`, `module.model.ts:1,26`, `module.response.ts:22`, `lesson-form-state.ts:3,35,107`.
   El compilador marca todos. Aparte, en `file.response.ts`, `url`/`extension`/`resource_type` pasan a
   opcionales (Scope A.2). Revisar a mano el `as` de `file-control-change.ts:76`: cambia de valores válidos
   pero sigue sin verificar nada, y un PDF sigue produciendo `'application'`, no `'document'`.
5. **Auth** (`auth.model.ts`, `auth.service.ts`): `User.avatar_url` a `string | null`, `User.id_file` a
   opcional; reescribir el comentario de `auth.service.ts:97-99`.
6. **Cerrar**: `npm run build` limpio y el pase manual de los dos casos que el compilador no cubre (ver
   Verificación).

Los pasos son independientes entre sí y cada uno cierra con `tsc --noEmit` limpio.

## Acceptance criteria

- [x] Ningún mapper aplica `??` sobre un campo que su DTO declara requerido y no-null. Para cada fila de las
      tablas A.1 y A.2, el campo está o requerido sin defensa, o opcional/nullable con defensa.
- [x] `spots_remaining` se declara **idéntico** en `CourseResponseDto` y `CoursePopulatedResponseDto`
      (`number | null`, requerido), y `grep -n "spots_remaining" src/app/mappers/course.mapper.ts` no
      devuelve ningún `??`.
- [x] `capacity` sigue siendo `?: number` en los dos DTO y sus dos `?? null` siguen en el mapper.
- [x] `grep -rn "?? \[\]" src/app/mappers/` no devuelve `module.mapper.ts` ni `pagination.mapper.ts`.
- [x] `grep -n "'image'" src/app/mappers/lesson.mapper.ts` no devuelve el `?? 'image'`.
- [x] Hay **una sola** unión para `resource_type` / `content_type` en todo `src/app`:
      `ResourceValidTypes = 'image' | 'video' | 'document'` en `file/models/file.model.ts:1`.
      `grep -rn "LessonContentType" src/` no devuelve nada, y `'raw'` / `'auto'` no aparecen en ninguna unión.
- [x] Los siete usos que tenía `LessonContentType` importan `ResourceValidTypes` de `@file/models/file.model`:
      el import va de `lesson`/`module` hacia `file`, no al revés.
- [x] Que la unión sea más ancha que el contrato (`'document'` que el backend no manda) quedó documentado
      como decisión de simplificación, no como descuido. El cast de `file-control-change.ts:76` quedó
      revisado a mano, porque el compilador no lo señala.
- [x] `CoursePopulated.owner` admite `null` y `CourseMapper.mapResponseToCoursePopulated` no desreferencia
      `response.owner` sin guarda. Un curso con owner borrado renderiza sin tirar.
- [x] `User.avatar_url` es `string | null` y `User.id_file` es opcional.
- [x] El comentario de `auth/services/auth.service.ts` ya no afirma que `PUT auth/password/` puede contestar
      sin `user`/`token` en éxito.
- [x] `lesson.response.ts` ya no tiene el TODO sobre el `id` opcional, y `id` es requerido.
- [x] `npx tsc -p tsconfig.app.json --noEmit` limpio y `npm run build` sin errores ni warnings nuevos.
- [x] Cada fila de las tablas A.1 y A.2 tiene su cita `archivo:línea` al fuente del backend. Ningún campo se
      resolvió "por intuición"; lo no verificado está en Out of scope y **no se tocó**.

## Decisiones

- **Sí:** la verificación es **leer el fuente del backend**, no levantarlo y loguear respuestas. Una
  respuesta logueada muestra una rama; el fuente muestra todas, incluido el `else` que devuelve los cuatro
  campos de `file` en `null`, que es justamente el caso que el pase manual no iba a producir. Y no depende de
  que el backend arranque, que era el único riesgo externo de la SPEC 17.
- **Sí:** cada fila lleva cita `archivo:línea`. Sin la cita la fila vuelve a ser una afirmación que alguien
  tiene que creer, que es el estado del que venimos. La cita también la hace reverificable cuando el backend
  cambie.
- **Sí:** esta spec se separa de la 17. La 17 es un movimiento mecánico de archivos; esto es una alineación
  de contrato con respuestas duras. Mezcladas, el documento creció hasta volverse difícil de leer y cada
  cambio en una mitad obligaba a releer la otra.
- **Sí:** `capacity` se queda como está, aunque sea la única fila donde "no hacer nada" es la resolución.
  Declararla `| null` por simetría con `spots_remaining` sería escribir una forma que el backend nunca manda.
  La asimetría es real: un campo se omite y el otro viaja nullable.
- **Sí:** el `?? null` sobre `file.extension` se queda, y además queda **anotado como deuda del backend**. La
  razón por la que puede faltar no es diseño: es que el `populate` del listado por curso proyecta
  `'_id url resource_type'` y el del detalle por id proyecta `'_id url resource_type extension'`
  (`lesson-datasource-impl.ts:65-70` vs `:79-85`). El frontend se tipa contra la realidad; que las dos
  proyecciones difieran es un bug de allá.
- **Sí:** `owner` nullable aunque obligue a tocar templates. `preserveNullAndEmptyArrays: true` está puesto a
  propósito para no perder el curso cuando el profesor fue borrado, así que el caso es parte del diseño del
  backend, no un borde teórico. Hoy ese curso hace que la página tire.
- **Sí:** una sola unión de tres valores (`'image' | 'video' | 'document'`) para `resource_type` y
  `content_type`, y vive en `file`. Dos uniones para el mismo campo del mismo recurso era el estado del que
  venimos, y la que sobrevive es la de `file` porque **`resource_type` es un campo del archivo**, no de la
  lección — por eso el nombre `ResourceValidTypes`. Mantener el tipo en `file` también conserva la dirección
  de dependencia que el repo ya tiene (`lesson` → `file`) en lugar de invertirla.
- **Sí:** `'raw'` y `'auto'` salen; `'document'` entra y se queda aunque el backend no lo acepte todavía. Los
  dos primeros son inalcanzables por tres capas del backend y sólo obligaban a manejar ramas imposibles. El
  tercero es una apuesta explícita a favor de la simplicidad: una unión en vez de dos, al precio de que el
  tipo sea más ancho que el contrato hasta que el backend acepte documentos. La contrapartida es que la unión
  **no sirve para exhaustividad**: un `switch` sobre ella tiene ramas que hoy no ocurren.
- **No:** arreglar las tres rutas inexistentes acá. Son correcciones funcionales — una de ellas cambia qué
  endpoint usa la página de detalle de curso — y meterlas en una spec de tipos hace un diff que no se puede
  revisar. Quedan documentadas con su cita.
- **No:** tocar lo que no se verificó. `orders`/`payments` no se leyeron, así que el `?? []` de
  `order.mapper.ts:31` sigue igual y anotado. Resolverlo por simetría con las otras filas sería exactamente
  la adivinanza que esta spec existe para eliminar.
- **No:** borrar `content_type` ni `duration_minutes` del frontend aunque el backend no los tenga en ninguna
  capa. La UI de la SPEC 11 los consume y `computeModuleStats` ya trata el `null` como "no hay dato": el tipo
  describe un contrato previsto que el backend todavía no cumple, y borrarlo sería deshacer UI que funciona.
  Queda documentado que hoy son siempre `null`.

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Abrir la opcionalidad de un campo propaga `undefined` a los templates y rompe el build con `strictTemplates` | Es el comportamiento buscado: si el campo puede faltar, el template tiene que decidir qué muestra. Los errores son de compilación, no de runtime, y cada paso cierra sólo con `tsc --noEmit` limpio |
| Angostar una unión de `resource_type` no rompe el cast de `file-control-change.ts:76` y el build pasa con un tipo que miente | Es el único lugar que hay que mirar a mano, y está en el criterio de aceptación. Es un `as`, así que el compilador no va a ayudar |
| El paso 4 mueve la unión que `39f100d` acaba de declarar en `lesson`, así que toca siete sitios ya tocados | El compilador marca los siete: borrar `LessonContentType` deja cada uso sin resolver. No hay forma de que quede uno a medias y compile. Va en su propio commit, separado de los campos opcionales de `FileResponseDto` |
| La unión más ancha que el contrato hace que alguien escriba un `switch` exhaustivo y crea que cubrió todo | Está en Decisiones y en Scope B: la unión **no sirve para exhaustividad**. `'document'` no llega hoy y `content_type` no llega nunca. Un `default` que no asuma nada es obligatorio |
| `owner` a `null` obliga a tocar más componentes de los previstos | Son los consumidores de `course().owner` de la SPEC 11 (`course-instructor`, `course-hero`). El paso 1 va solo y cierra con `tsc` limpio, así que el alcance real se ve antes de seguir |
| El backend cambia y las citas quedan viejas | Están ancladas al estado `1e64265` y dicen el archivo, así que reverificar es volver a leer el mismo lugar. La sección "Backend" del `CLAUDE.md` deja el procedimiento escrito |
| Esta spec y la 17 tocan los mismos mappers (`course`, `lesson`, `module`) | El orden es 17 → 21. La 17 mueve símbolos entre archivos y borra métodos muertos; esta cambia opcionalidad dentro de los métodos que quedan. Al revés, el diff de la 17 cae sobre líneas que esta ya editó |

## Lo que esta spec **no** hace

- Arreglar `GET courses/detailed/:id`, `POST teacher-requests/`, `GET file/get/:public_id` ni
  `DELETE file/:id`.
- Modelar `balance`.
- Resolver `order.mapper.ts` ni `min_length`/`max_length` de MercadoPago.
- Retipar `confirmEmailVerification`.
- Borrar `content_type` / `duration_minutes`.
- Agregar validación en runtime.
- Arreglar el target `ng test`.

Cada uno, si se necesita, va en su propia spec.

**Finalizado la implementación de la spec, lanzar el agente sin contexto a partir de el comando /revisar y documentar la deuda tecnica para mandar por mensaje a telegram tal como lo indica la spec.**