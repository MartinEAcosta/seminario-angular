# SPEC 17 — Los DTOs de salida y la limpieza del contrato que la SPEC 15 dejó a la vista

> **Status:** Borrador
> **Depends on:** SPEC 15 (separar los DTOs por feature), SPEC 16 (toast decidido por el componente — toca `auth`, `file` y `teacher-request` service, que esta spec también abre), SPEC 19 (estandarizar el sufijo `*.model.ts` — renombró los catorce archivos que esta spec cita y ya borró el alias `@interfaces/*` del Scope G.5 / paso 7)
> **Followed by:** SPEC 21 (alinear el contrato contra el fuente del backend — se llevó el punto D y el paso 6 de esta spec)
> **Date:** 2026-11-18 (referencias de línea reverificadas contra `main` `b5094eb`, 2026-12-09)
> **Objective:** Terminar el corte entre modelo interno y contrato del backend que la SPEC 15 hizo sólo del lado entrante, separando los DTOs de salida en un `*.request.ts` por feature, devolviéndole al mapper la construcción del body, y borrando el código muerto que el movimiento dejó a la vista.

> **Esta spec es sólo el movimiento mecánico.** La alineación de opcionalidad y nullability de los DTO contra
> lo que el backend realmente manda —lo que era el punto D y el paso 6— vive ahora en la
> **SPEC 21** (`21-alinear-contrato-contra-el-backend.md`), que la resuelve leyendo el fuente del backend con
> cita `archivo:línea` en vez de levantarlo y loguear respuestas. Las dos se pueden implementar por separado;
> el orden es 17 → 21.

## Por qué existe esta spec

La SPEC 15 movió la mitad **entrante** del contrato: nueve `*.response.ts`, uno por feature. La mitad
**saliente** quedó donde estaba, mezclada con el modelo interno: `CourseDTO` vive en `course.model.ts`,
`UserDTO` en `auth.model.ts`, `ModuleDTO` en `module.model.ts`. El resultado es un archivo de modelo
que declara dos cosas de naturaleza distinta — lo que la app usa internamente y lo que le manda al backend —
y un `*.response.ts` al lado que declara la tercera. El triángulo que la SPEC 15 describió (modelo ≠ DTO ≠
mapper) está dibujado a medias.

Hay además algo que esa spec no pudo arreglar porque era de movimiento, y que ahora está a la vista en vez
de a cien líneas de distancia:

- **Contratos sin consumidor.** La SPEC 15 creó archivos "la feature es dueña del contrato que consume" para
  contratos que nadie consume. La cadena completa de issuers (`IssuerResponseDto`, la entidad `Issuer` y dos
  métodos de `PaymentMapper`) no tiene un solo llamador: los medios de pago se resuelven client-side desde el
  BIN. Dentro de esa cadena muerta vive el único bug real de los mappers (`payment.mapper.ts:17` copia
  `thumbnail` en `secure_thumbnail`), así que el borrado lo resuelve sin que haya nada que arreglar.

La otra cosa que quedó a la vista —los mappers que aplican `??` sobre campos que su propio DTO declara
requeridos y no-null— era el punto D de esta spec y **se fue a la SPEC 21**. No es un movimiento de
archivos: cada campo necesita una respuesta sobre qué manda el backend, y mezclar eso con el diff mecánico
obligaba a leer las dos mitades juntas.

Y la SPEC 15 dejó explícitamente sin escribir las reglas que su propio diff tuvo que improvisar: cuándo una
feature necesita más de un archivo de contrato, qué orden llevan los imports, `import type` o `import`,
comillas. Esta spec las fija — sólo para los archivos que abre, no con una pasada global.

## Scope

### In

**A. Los DTOs de salida pasan a un `*.request.ts` por feature.** Simetría exacta con los nueve
`*.response.ts`, y la misma regla de dependencia: `request` → `interface`, nunca al revés.

| Archivo nuevo | Símbolos que recibe | De dónde salen |
| --- | --- | --- |
| `src/app/course/models/course.request.ts` | `CourseDTO` | `course.model.ts` |
| `src/app/lesson/models/lesson.request.ts` | `SaveLessonDto` | `lesson.model.ts` |
| `src/app/module/models/module.request.ts` | `ModuleDTO` | `module.model.ts` |
| `src/app/teacher-request/models/teacher-request.request.ts` | `TeacherRequestDTO` | `teacher-request.model.ts` |
| `src/app/payment/models/payment.request.ts` | `CreateOrderRequestDTO`, `OrderPayerDTO`, `ItemQuantity` | `payment.model.ts`, `cart/models/cart-item.model.ts` |
| `src/app/auth/models/auth.request.ts` | `UserDTO`, `PasswordDTO` | `auth.model.ts` |

`category`, `enrollment` y `file` no reciben archivo: `Category`, `Enrollment`, `EnrollmentDetailed` y
`EnrollmentStatus` no son DTOs de salida, y `FileService` manda `FormData`, no un tipo. `ItemQuantity` se va
de `cart` a `payment` porque es parte del body de `POST /orders/` — la feature dueña del endpoint es dueña
del contrato, que es la regla que fijó la SPEC 15. Eso invierte el import que hoy existe (`payment.model.ts:1`
importa de `@cart/*`): a partir de acá `cart/state/cart-state.ts:5` importa de `@payment/models/payment.request`.
Hay **tres** importadores de `ItemQuantity`, no uno: `cart-state.ts:5` (hoy relativo, `'../models/cart-item.model'`),
`payment.model.ts:1` y `payment.service.ts:13` — los dos últimos pasan a ser imports intra-feature.

`shared/search/models/` (`course-search.model.ts`, `filter.model.ts`, agregados en `5b735d0`) queda afuera:
tipa el estado de búsqueda del cliente, no un contrato HTTP. `CourseQueryMapper.toRequestParams` ya traduce
esa query al vocabulario del backend sin pasar por un DTO, y eso se deja como está.

**B. `AuthResponse` se convierte en un DTO de verdad.** Nace `src/app/auth/models/auth.response.ts` con:

- `AuthResponseDto` (`{ ok: boolean; user: UserResponseDto; token: string }`), renombrado desde
  `AuthResponse`.
- `UserResponseDto` nuevo: la forma cruda que manda el backend para el usuario (`id`, `first_name`,
  `last_name`, `email`, `isEmailVerified`, `role`, `avatar_url`, `id_file`), hoy inexistente.

Hoy `AuthResponse` embute el modelo interno `User`, de modo que `AuthMapper.mapResponseToUser` mapea modelo
→ modelo: es el único mapper del repo que no mapea nada. Con `UserResponseDto` pasa a mapear DTO → `User`.
Los campos son por ahora idénticos; el punto es que dejen de ser el **mismo tipo**, para que un cambio del
backend se pueda absorber en el mapper sin tocar `User`. `auth/models/auth.model.ts` queda con exactamente
dos símbolos: `AuthStatus` y `User` (`UserDTO` y `PasswordDTO` se van a `auth.request.ts`, `AuthResponse` a
`auth.response.ts`).

`AuthResponse` tiene **once** referencias en dos archivos (`auth.service.ts:9,45,47,62,70,78,93,121,183,204`
y `auth.mapper.ts:2,6`), no dos: cada `http.post<AuthResponse>` del servicio hay que reapuntar a
`AuthResponseDto`.

`user` y `token` se declaran **requeridos**, que es lo que el backend manda en el camino felíz de todos los
endpoints que usan este sobre. La guarda de `auth.service.ts:100` y su comentario los revisa la SPEC 21.

**C. Las uniones inline duplicadas se reemplazan por una sola, la de `file`.**

Había **cuatro** copias anónimas del concepto, más dos en los `*.response.ts`. Todas pasan a
`ResourceValidTypes`, importada de `@file/models/file.model`:

| Dónde | Qué era |
| --- | --- |
| `lesson.model.ts:22` | `'image' \| 'video' \| null` |
| `lesson.response.ts:29` | `'image' \| 'video'` |
| `module.model.ts:25` | `'video' \| 'document' \| null` |
| `module.response.ts:22` | `'video' \| 'document' \| null` |
| `lesson-form-state.ts:35` | `signal<'image' \| 'video' \| null>` |
| `lesson-form-state.ts:95` | param de `setTypeMedia` |

**Una sola unión, y vive en `file`.** `resource_type` es un campo **del archivo**, no de la lección — de ahí
el nombre `ResourceValidTypes`. Así que la unión se queda donde está (`file/models/file.model.ts:1`) y
`lesson` y `module` la importan, que es la dirección de dependencia que el repo ya tiene.

**Estado actual, a corregir:** `39f100d` implementó este punto pero con la unión declarada en
`lesson/models/lesson.model.ts:1` y con el nombre `LessonContentType`. El valor del cambio —matar las copias
anónimas— ya está; lo que falta es reubicarla. **Eso lo hace el Scope B de la SPEC 21**, junto con ajustar
sus valores a `'image' | 'video' | 'document'`. Esta spec no vuelve a tocar esos archivos.

**Advertencia aparte:** `content_type` no existe en ninguna capa del backend — la lección anidada que manda
es sólo `{ id, title, lesson_number }` (ver SPEC 21, Out of scope). El campo se tipa igual, porque la UI de
la SPEC 11 lo consume y `computeModuleStats` ya trata el `null` como "no hay dato", pero hoy **tipa un campo
sin dato detrás**: por eso la unión termina llevando un `'document'` que nadie manda.

**E. Se borra el código muerto.**

- Cadena issuer completa: `IssuerResponseDto` (`payment.response.ts:4`), la entidad `Issuer`
  (`payment.model.ts:3`), `PaymentMapper.mapIssuerListResponseToEntityArray` (`payment.mapper.ts:7`),
  `PaymentMapper.mapIssuerResponseToEntity` (`payment.mapper.ts:11`) y los dos imports de
  `payment.mapper.ts:1,3`. El bug `secure_thumbnail: response.thumbnail` (`payment.mapper.ts:17`) desaparece
  con ella. `payment.service.ts` ya no importa nada de issuer (lo sacó la SPEC 19), así que ahí no hay nada
  que borrar.
- `CourseMapper.mapResponseToCourseArray` (`course.mapper.ts:63`),
  `LessonMapper.mapResponseToLessonArray` (`lesson.mapper.ts:30`) y
  `ModuleMapper.mapResponseToModuleArray` (`module.mapper.ts:27`) — cero llamadores. Las variantes
  `*PopulatedArray` **sí** se usan (`module.service.ts:55`, `lesson.service.ts:27`) y no se tocan.
- `LessonDto` (`lesson/models/lesson.model.ts:38`): cero consumidores en todo el repo, ni siquiera su
  propio archivo lo usa. **Hallazgo de esta spec**, no estaba en la deuda de la 15. No confundir con
  `SaveLessonDto`, que sí se usa.

**F. Ningún método de `FileService` devuelve el sobre crudo al llamador.** Son **tres** los que lo hacen hoy,
los tres en `file/services/file.service.ts`, y cada uno se resuelve distinto:

- **`getFileByPublicId` (`:78-90`) se borra.** Pega a `GET file/get/:public_id`, que **no existe en el
  backend**: la única lectura individual es `GET /file/:id`, y `:id` es el `_id` de Mongo, no el `public_id`
  de Cloudinary (ver SPEC 21, "Rutas que el frontend llama y el backend no expone"). No tiene llamadores, así
  que no hay nada que reapuntar. Pasarlo por `FileMapper` —como planteaba el borrador de esta spec— sería
  darle una firma prolija a un método que no puede funcionar.
- **`deleteFile` (`:49`) y `deleteCourseThumbnail` (`:64`)** declaran `Observable<ApiResponse<boolean>>` y
  pasan a `Observable<boolean>` leyendo `.data`. No llevan mapper: `boolean` no es un DTO, no hay nada que
  traducir. `deleteFile` tiene un llamador (`auth/pages/user-profile-page/user-profile-page.component.ts:103`)
  que hay que reapuntar; `deleteCourseThumbnail` no tiene ninguno.

  Ojo: los **paths** de esos dos endpoints tampoco matchean al backend (espera
  `DELETE /api/file/:folder/:id_entity`, dos segmentos). Esta spec **no** los corrige — sólo desenvuelve el
  sobre. El path queda documentado en la SPEC 21.

`lesson.service.getLessonById` ya está bien: es `http.get<ApiResponse<LessonResponseDto>>` +
`lessonResponse.data` (`lesson.service.ts:36-47`), y no queda ningún `http.get<any>` / `post<any>` /
`put<any>` en `src/app`.

**G. Convenciones, como sección normativa.** Se escriben acá y se aplican **sólo a los archivos que esta
spec abre** — sin pasada global por el repo:

1. **Archivos de contrato por feature:** un `*.response.ts` y un `*.request.ts`. Se parte en más de uno sólo
   cuando la feature ya tiene dos modelos internos separados — el único caso es `payment` / `order`, que
   espeja el split preexistente entre `payment.model.ts` y `order.model.ts`. **Nunca** por cantidad
   de endpoints.
2. **Orden de imports:** Angular → `rxjs` → aliases de feature → relativos; dentro de los aliases, el modelo
   antes que su `.response` / `.request`.
3. **`import type`** para todo lo que se importa solamente como tipo.
4. **Comillas simples** en todo archivo que la spec toque, en vez de seguir el estilo del archivo huésped.
5. **Un tipo, una ruta: se borra el alias `@interfaces/*`.** *(Ya ejecutado por la SPEC 19, que tuvo que
   tocar los mismos imports para el rename de sufijo. Queda acá como registro del criterio.)* Sale de
   `tsconfig.json` y sus siete imports
   pasan al alias de la feature dueña del tipo: `cart/models/cart.model.ts`,
   `course/components/course-carousel`, `course/components/course-featured`, `course/resolver/course-resolver`,
   `course/state/course-form/course-form-state`, `shared/components/btns/btn-remove` (los seis a
   `@course/models/course.model`) y `user/state/user-state.ts` (a `@auth/models/auth.model`).
6. **Un `*.request.ts` se importa para anotar un borde, nunca para construir el body.** Ver el punto H: la
   construcción es del mapper. Las cabeceras de los seis `*.request.ts` dicen eso en vez de copiar la frase
   del `*.response.ts` ("nada de este archivo llega a un componente"), que sería un invariante falso — un
   `output<TeacherRequestDTO>()` o el parámetro de un handler son anotaciones legítimas en un componente.

**H. El mapper construye el body; el componente sólo lo entrega.** Un DTO es un `interface`: no existe en
runtime y no puede producir nada. El repo ya tiene cinco métodos salientes de DTO (`AuthMapper.mapFormToUserDTO`,
`mapFormToPasswordDTO`, `CourseMapper.mapToCourseDto`, `LessonMapper.mapToCreateLessonDto`,
`ModuleMapper.mapToModuleDto`), así que la regla no es nueva — está incumplida en dos lugares y de más en un
tercero. Hay además dos métodos salientes que **no** producen un DTO: `CourseQueryMapper.toQueryParams` y
`toRequestParams`, que traducen `CourseSearchQuery` a query params. No cuentan para esta regla ni se tocan —
refuerzan que construir el lado saliente es del mapper.

- `teacher-request/components/teacher-request-form/teacher-request-form.component.ts:82-90` arma el literal
  `TeacherRequestDTO` a mano, con el `experienceLevel!` y el spread condicional de `portfolioUrl` adentro
  del componente. `TeacherRequestMapper` tiene sólo el lado entrante
  (`mapApiResponseToTeacherRequest`). **Nace
  `TeacherRequestMapper.mapFormToTeacherRequestDTO( form : FormGroup ) : TeacherRequestDTO`** con esa lógica
  movida tal cual, y el componente queda con `this.submitRequest.emit( TeacherRequestMapper.mapFormToTeacherRequestDTO( this.teacherRequestForm ) )`.
  El `output<TeacherRequestDTO>()` (`:24`) y el handler `onSubmitRequest( teacherRequestDTO : TeacherRequestDTO )`
  de `become-teacher-page.component.ts:65` se quedan: son el borde, no la construcción.
- `payment/state/checkout-form-state.ts:238-253` arma `CreateOrderRequestDTO` a mano. **Nace
  `OrderMapper.mapCheckoutToCreateOrderRequest( items, token, paymentMethod, installments, cardholder )`**
  y el state pasa a juntar los insumos y delegar la forma. No recibe un `FormGroup` porque el payload
  compone tres fuentes (los items del carrito, el token que devuelve `createCardToken` y el form del
  titular); la firma es explícita por eso. Beneficio extra: el payload que lleva el token de la tarjeta, el
  mail y el documento queda escrito en **un** solo lugar, que es más fácil de mantener fuera de un `console.log`.
- `auth/components/form-login/form-login.component.ts:67` (import en `:10`) **ya** pasa por `AuthMapper.mapFormToUserDTO`; su
  import de `UserDTO` sólo anota una variable local cuyo tipo el mapper ya devuelve. Se borra la anotación
  redundante y con ella el import: ese componente deja de tocar el DTO.

### Out of scope

- **La opcionalidad y nullability de los DTO.** Era el punto D y el paso 6; está en la **SPEC 21**, resuelta
  campo por campo contra el fuente del backend. Incluye `spots_remaining`, `capacity`, los `?? []` de module
  y pagination, los cuatro campos de `LessonPopulatedResponseDto.file`, dónde vive la unión de
  `resource_type` y qué valores lleva, el `owner` nullable y la guarda de `auth.service.ts:100`.
- **Mover los mappers de `src/app/mappers/` a cada feature.** Son **13** archivos más todos sus importadores,
  y es otro diff mecánico del tamaño del paso 1 de la SPEC 15. Va en su propia spec, junto con qué pasa con
  el alias `@mappers/*` y con los dos que no tienen feature obvia: `query-params.mapper.ts` es una interfaz
  genérica y `pagination.mapper.ts` opera sobre el sobre compartido.
- **Partir `LessonResponseDto` en respuesta + request** (deuda 15.1). Arrastra los modelos internos y no es un
  movimiento. El `id ?: string` que la acompañaba lo resuelve la SPEC 21: el backend manda `id` siempre.
- **`min_length` / `max_length` de `IdentificationTypeResponseDto`** tipados `string` donde MercadoPago
  documenta número (deuda 15.1). Necesita una respuesta real del endpoint de identification-types, que es
  verificación de datos, no de tipos.
- **`teacher-request.response.ts` tipando `experience_level` con `TeacherExperienceLevel`**, la misma unión
  que tipa las opciones del formulario (deuda 15.6). Se deja y se documenta: duplicar la unión contradice
  directamente la deduplicación que la SPEC 15 hizo a propósito. El riesgo queda anotado — un valor nuevo
  del backend obliga a editar el archivo que tipa la UI.
- **Validación en runtime de los DTOs** (zod, valibot, guards a mano). El repo no tiene librería de
  validación y agregar una es una decisión de stack, no de tipado.
- **Renombrar `shared/models/api.response.ts` a singular** (deuda 15.4). Sigue siendo 18 imports por cero
  ganancia.
- **Revisar los otros dos aliases torcidos.** `@guards/*` resuelve a `auth/guards/*` y no a un directorio
  top-level, y `@mappers/*` queda sin destino si algún día los mappers se van a su feature. Los dos son
  single-target: el nombre engaña, pero ninguna ruta es ambigua. Distinto problema que `@interfaces/*`.
- **Barrels `index.ts` en los `models/`.** La única línea de `tsconfig.json` que esta spec toca es el borrado
  de `@interfaces/*` (punto G.5).
- **Tests.** `ng test` no compila en este repo desde antes (`angular.json` referencia `@videojs/themes`, que
  no está instalado — ver `CLAUDE.md`). La verificación es la misma que usó la SPEC 15: `tsc --noEmit` por
  paso, `npm run build` al final y pase manual.

## Data model

Esta spec no introduce estructuras de datos nuevas en runtime, pero **sí cambia declaraciones de tipo**, a
diferencia de la SPEC 15:

- **Nuevo:** `UserResponseDto` (`auth/models/auth.response.ts`) — la forma cruda del usuario, que hoy no
  existe como tipo propio.
- **Reusado, no nuevo:** `ResourceValidTypes` (`file/models/file.model.ts`) pasa a tipar los seis sitios que
  declaraban la unión inline, en `lesson` y `module`. Sus valores los ajusta la SPEC 21.
- **Nuevos métodos de mapper (punto H):** `TeacherRequestMapper.mapFormToTeacherRequestDTO` y
  `OrderMapper.mapCheckoutToCreateOrderRequest`. No agregan tipos: mueven código que hoy vive en un
  componente y en un state.
- **Renombrado:** `AuthResponse` → `AuthResponseDto`, y su campo `user` pasa de `User` a `UserResponseDto`.
- **Borrado:** `Issuer`, `IssuerResponseDto`, `LessonDto`.
- **Movido sin cambios:** `CourseDTO`, `SaveLessonDto`, `ModuleDTO`, `TeacherRequestDTO`,
  `CreateOrderRequestDTO`, `OrderPayerDTO`, `ItemQuantity`, `UserDTO`, `PasswordDTO`.
- **Sin cambios de opcionalidad.** Ninguna declaración pasa de requerida a opcional ni al revés en esta
  spec: eso es la SPEC 21. Acá los símbolos cambian de archivo y de nombre, no de forma — salvo
  `AuthResponseDto.user`, que pasa de `User` a `UserResponseDto`.

## Implementation plan

1. **Crear los seis `*.request.ts` y reapuntar sus importadores.** Un commit por feature o uno solo, pero el
   símbolo se borra del `*.model.ts` en el mismo paso en que nace en el `*.request.ts` — corte limpio,
   sin re-export de compatibilidad, igual que la SPEC 15: el compilador es el checklist. `ItemQuantity` es
   el único que cambia de feature (cart → payment) y por lo tanto el único cuyo import se invierte.
   `npx tsc -p tsconfig.app.json --noEmit` limpio al cerrar el paso.

2. **Crear `auth/models/auth.response.ts`.** Declarar `UserResponseDto` y `AuthResponseDto`, borrar
   `AuthResponse` de `auth.model.ts`, y reescribir `AuthMapper.mapResponseToUser` para que su parámetro
   sea `AuthResponseDto` — el cuerpo del método no cambia, pero ahora cruza una frontera real. Reapuntar las
   once referencias: `auth/services/auth.service.ts:9,45,47,62,70,78,93,121,183,204` y
   `mappers/auth.mapper.ts:2,6`. `user` y `token` se declaran requeridos.

3. **Reemplazar las uniones inline por `ResourceValidTypes`**, importada de `@file/models/file.model`, en los
   seis sitios de la tabla del punto C. **Parcialmente hecho en `39f100d`**, que mató las copias anónimas
   pero declaró la unión en `lesson.model.ts:1` como `LessonContentType`. Reubicarla a `file` y ajustar sus
   valores es el paso 4 de la SPEC 21; acá no se vuelve a tocar.

4. **Devolverle al mapper la construcción del body** (punto H). Crear
   `TeacherRequestMapper.mapFormToTeacherRequestDTO` moviendo las líneas 82-90 del componente tal cual
   (el destructuring de `getRawValue()` incluido), y
   dejar el `submit()` del formulario en una sola llamada. Crear
   `OrderMapper.mapCheckoutToCreateOrderRequest` moviendo el literal de `checkout-form-state.ts:238-253`,
   con el comentario de "este payload no se loguea nunca" pegado al método. Borrar la anotación redundante
   y el import de `UserDTO` en `form-login.component.ts`. El `/become-teacher` y el `/payment/buy/pay`
   tienen que seguir enviando exactamente el mismo body: el payload es idéntico campo por campo, incluido
   el `portfolioUrl` que se omite cuando viene vacío.

5. **Borrar el código muerto** (punto E, en un commit propio y aislado para que el borrado se pueda revertir
   solo si aparece un consumidor): cadena issuer, los tres `map*Array` sin llamadores, `LessonDto`.
   `npm run build` después de este paso: es el único con riesgo de comportamiento.

6. **Limpiar `FileService`** (punto F). Borrar `getFileByPublicId`, que pega a un endpoint inexistente y no
   tiene llamadores. Pasar `deleteFile` y `deleteCourseThumbnail` de `Observable<ApiResponse<boolean>>` a
   `Observable<boolean>` leyendo `.data` — sin mapper, `boolean` no es un DTO. `deleteFile` tiene **un**
   llamador (`auth/pages/user-profile-page/user-profile-page.component.ts:103`), que hay que reapuntar;
   `deleteCourseThumbnail` no tiene ninguno. Los paths de esos dos endpoints **no** se corrigen acá.

7. ~~**Borrar el alias `@interfaces/*`.**~~ **Hecho en la SPEC 19.** Los siete imports se reapuntaron a su
   alias de feature y la entrada salió de `tsconfig.json`, en ese orden. Nada que hacer acá.

8. **Aplicar las convenciones del punto G a los archivos tocados** y escribir las cabeceras de los seis
   `*.request.ts` con el invariante correcto (se importa para anotar un borde; construir es del mapper).
   Cerrar con `npm run build` y el pase manual: explorar cursos, abrir `/course/:id`, agregar al carrito,
   llegar a `/payment/buy/pay` y pagar con una tarjeta de prueba, abrir `/auth/me`, enviar una solicitud en
   `/become-teacher` y abrir una lección con archivo.

## Acceptance criteria

- [ ] Existen los seis `*.request.ts` listados en Scope A, y ningún `*.model.ts` declara un DTO de
      salida: `grep -rn "DTO\|Dto" src/app/*/models/*.model.ts` no devuelve ninguna declaración
      `export interface` / `export type` de un tipo de request.
- [ ] `grep -rn "ItemQuantity" src/app --include=*.ts` no muestra ninguna declaración en `cart/`, y
      `cart/state/cart-state.ts` la importa de `@payment/models/payment.request`.
- [ ] `auth/models/auth.response.ts` existe con `AuthResponseDto` y `UserResponseDto`;
      `grep -rn "\bAuthResponse\b" src/` no devuelve nada y `AuthMapper.mapResponseToUser` recibe
      `AuthResponseDto`, no un tipo que embuta `User`.
- [ ] `auth/models/auth.model.ts` exporta exactamente dos símbolos: `AuthStatus` y `User`.
- [x] No queda ninguna copia inline de las uniones:
      `grep -rn "'image' | 'video'\|'video' | 'document'" src/app --include=*.ts` devuelve sólo
      declaraciones de tipo, ningún uso. **Cumplido en `39f100d`.** Que la declaración que sobrevive sea
      `ResourceValidTypes` en `file` y no `LessonContentType` en `lesson` lo cierra la SPEC 21.
- [ ] `grep -rn "Issuer" src/app --include=*.ts` no devuelve nada salvo el comentario de
      `mercadopago-fields.model.ts:2`, que menciona `mp.getIssuers` como parte de la API del SDK. Hoy
      devuelve ocho líneas, siete de ellas en `payment.mapper.ts` / `payment.model.ts` / `payment.response.ts`.
- [ ] `grep -rn "mapResponseToCourseArray\|mapResponseToLessonArray\|mapResponseToModuleArray\|LessonDto" src/`
      no devuelve nada. Las tres variantes `*PopulatedArray` siguen existiendo y siguen teniendo su llamador.
- [ ] **Ninguna declaración cambió de opcionalidad.** `git diff` no muestra ningún `?:` agregado o quitado ni
      ningún `| null` agregado o quitado: esta spec mueve y renombra, no retipa. Las defensas `??` de los
      mappers siguen exactamente como estaban — resolverlas es la SPEC 21.
- [ ] `grep -rn "getFileByPublicId" src/` no devuelve nada, y ningún método de ningún servicio devuelve un
      `ApiResponse<...>` crudo al llamador: `grep -rn "Observable<ApiResponse" src/app --include=*.service.ts`
      no devuelve nada (hoy devuelve `file.service.ts:49` y `:64`).
- [ ] Ningún componente construye un DTO de salida: `TeacherRequestMapper.mapFormToTeacherRequestDTO` y
      `OrderMapper.mapCheckoutToCreateOrderRequest` existen, y ni `teacher-request-form.component.ts` ni
      `checkout-form-state.ts` contienen un literal de objeto anotado con un tipo de request.
- [ ] `form-login.component.ts` no importa `UserDTO`.
- [ ] Los únicos componentes que importan un `*.request.ts` lo hacen para anotar un borde — un `output<>()`
      o un parámetro de handler — no para armar el objeto.
- [ ] Las cabeceras de los seis `*.request.ts` **no** repiten la frase "nada de este archivo se usa en un
      componente": dicen que se importa para anotar un borde y que construir el body es del mapper.
- [x] `grep -rn "@interfaces/" src/` no devuelve nada y `tsconfig.json` ya no declara la entrada
      `@interfaces/*`. **Cumplido por la SPEC 19.**
- [ ] `npx tsc -p tsconfig.app.json --noEmit` limpio y `npm run build` sin errores ni warnings nuevos.
- [ ] Pase manual con el backend corriendo: explorar cursos, `/course/:id`, agregar al carrito,
      `/payment/buy/pay`, `/auth/me` y una lección con archivo — todo renderiza los mismos datos que antes.
- [ ] El `POST orders/` de `/payment/buy/pay` sale **idéntico**, comparado campo por campo en la pestaña
      Network contra lo que enviaba antes del cambio. Es el único body verificable de los dos que cambian de
      dueño: el `POST teacher-requests/` de `/become-teacher` **no se puede comparar contra una respuesta
      real** porque ese endpoint no existe en el backend (ver SPEC 21). Para ése, la comparación es del
      payload en Network contra el literal que armaba el componente, incluido que `portfolioUrl` se omita
      cuando el campo quedó vacío.

## Decisiones

- **Sí:** un `*.request.ts` por feature, simétrico al `*.response.ts`. Meter los DTOs de salida dentro del
  `*.response.ts` obligaría a renombrar los nueve archivos que la SPEC 15 acaba de crear (a `*.dto.ts` o
  `*.api.ts`), que es otro diff mecánico sobre lo recién movido. Dejarlos en el `*.model.ts` conserva la
  asimetría que esta spec existe para cerrar.
- **Sí:** `ItemQuantity` se va a `payment`. Es parte del body de `POST /orders/`, y la regla que la SPEC 15
  fijó es que la feature dueña del endpoint es dueña del contrato. Que `cart` lo produzca no lo hace suyo:
  `cart-state.getItemsArray()` es justamente el traductor.
- **Sí:** `UserResponseDto` nuevo, aunque sus campos sean hoy idénticos a `User`. El punto no es que difieran
  ahora, es que puedan diferir sin que el cambio llegue al modelo interno. Mientras `AuthResponse` embuta
  `User`, el mapper es decorativo y el día que el backend renombre un campo hay que tocar `User` y con él
  todo componente que lo lea.
- **Sí:** `AuthResponse` se renombra a `AuthResponseDto`. La SPEC 15 decidió no renombrar símbolos porque
  convertía un diff mecánico en uno que había que leer línea por línea; acá el tipo **cambia de forma** de
  todos modos (su campo `user` pasa a ser otro tipo), así que el diff hay que leerlo igual y el nombre queda
  alineado con los otros diez DTOs.
- **Sí:** la alineación de opcionalidad sale de esta spec y va a la 20. Son dos trabajos de naturaleza
  distinta: acá los símbolos cambian de archivo y el compilador es el checklist completo; allá cada campo
  necesita una respuesta sobre qué manda el backend y el compilador no la tiene. Mezclados, el documento
  obligaba a leer las dos mitades juntas y cada edición en una pedía releer la otra.
- **Sí:** esta spec **no toca ninguna defensa `??`**, ni siquiera las que parecen obvias. Un `??` que se
  borra "de paso" dentro de un diff de mudanza es un cambio de comportamiento escondido en un commit
  mecánico. Si la 20 no se implementa nunca, las defensas quedan como están y el repo sigue funcionando
  igual que hoy.
- **Sí:** las uniones compartidas viven en el archivo de modelo de la feature dueña del **concepto**, no de
  la que las usa. `resource_type` es un campo del archivo, así que `ResourceValidTypes` es de `file` y
  `lesson`/`module` la importan — también porque esa es la dirección de dependencia que el repo ya tiene. La
  alternativa — que cada feature declare la suya — deja el mismo concepto con dos nombres, que es el estado
  del que venimos.
- **Sí:** una sola unión para `content_type` y `resource_type`, en vez de las dos que planteaba el borrador.
  El precio es que el tipo queda más ancho que el contrato (`'document'` que el backend no acepta todavía), y
  se paga a propósito: un tipo, un nombre, una ruta. La consecuencia —que la unión no sirva para
  exhaustividad— queda registrada en la SPEC 21.
- **Sí:** borrar la cadena issuer completa en vez de arreglar `secure_thumbnail: response.thumbnail`.
  Arreglar un mapper que nadie llama es trabajo que no se puede verificar; el borrado sí. El criterio es el
  mismo que para los tres `map*Array` y `LessonDto`: si nadie lo usa, no se arregla, se borra. Va en su
  propio commit para poder revertirlo solo.
- **Sí:** el mapper construye el body, no el componente. Un DTO es un `interface`: no sobrevive a la
  compilación y no puede producir nada, así que alguien tiene que escribir el objeto — y el repo ya decidió
  quién, con cinco métodos salientes en cuatro mappers. Los dos lugares que lo incumplen no son excepciones
  legítimas: son los dos únicos que nunca tuvieron su mitad saliente escrita. Con eso la regla "un
  componente no construye un DTO" se puede verificar en vez de quedar como aspiración.
- **Sí:** `OrderMapper.mapCheckoutToCreateOrderRequest` recibe cinco argumentos y no un `FormGroup`, a
  diferencia de los otros cinco métodos salientes. El payload de `POST /orders/` compone tres fuentes (items
  del carrito, token de `createCardToken`, form del titular) y no existe ningún formulario que las tenga a
  las tres: forzar la firma uniforme obligaría a inventar un form intermedio. La firma explícita es el
  precio correcto por tener el payload con el token de la tarjeta escrito en un solo lugar del repo.
- **Sí:** se borra el alias `@interfaces/*`, no sólo el import de `cart`. Es multi-target sobre cuatro
  carpetas, así que la ruta no dice de qué feature es el tipo; permite dos deletreos del mismo archivo, lo
  que hace mentir a cualquier `grep` de importadores — es exactamente lo que le pasó a la auditoría de la
  SPEC 15, que escribió "un solo consumidor real" habiendo siete; y resuelve probando los cuatro destinos en
  orden, de modo que un archivo nuevo con el mismo nombre en un destino anterior shadowea sin avisar. La
  SPEC 15 lo dejó afuera porque tocarlo eran 60 imports: hoy son siete y una línea de `tsconfig.json`, así
  que el precedente no aplica.
- **No:** borrar `id_user`, `date` y `method` de `OrderResponseDto` aunque `OrderMapper` no los lea. Un
  `*.response.ts` **describe lo que el backend manda**, no lo que la app consume: recortarlo a los campos
  usados lo convierte en una vista parcial y esconde información del contrato. Es distinto de
  `IssuerResponseDto`, donde lo muerto es el endpoint entero.
- **No:** separar `experience_level` del DTO de la unión que tipa el formulario. Son textualmente idénticas
  y duplicarlas es deshacer la deduplicación que la SPEC 15 hizo a propósito. El riesgo queda documentado,
  no mitigado.
- **No:** validación en runtime. Los campos que pueden faltar se resuelven angostando o abriendo el **tipo**
  (en la SPEC 21), no agregando guards: el repo no tiene librería de validación y meter una es una decisión
  de stack que merece su propia discusión.
- **No:** mover los mappers a su feature, aunque sea el paso lógico siguiente y la deuda lo señale. Mezclar
  11 archivos de mudanza con decisiones de modelado vuelve el diff ilegible, que es exactamente el motivo por
  el que la SPEC 15 puso su rename en el paso 1 y solo.
- **Convenciones sólo en los archivos tocados.** Fijar la regla es útil ahora; aplicarla con una pasada
  global al repo mezcla un reformateo de cientos de líneas con un cambio de contrato y hace imposible leer
  ninguno de los dos.

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Borrar la cadena issuer rompe algo que no aparece en un `grep` (uso dinámico, string en un template) | `IssuerResponseDto` e `Issuer` son tipos: no existen en runtime y no pueden referenciarse desde un `.html`. Los dos métodos de `PaymentMapper` son estáticos y se llaman por nombre. El commit va aislado para revertirlo sin arrastrar el resto. |
| Mover `ItemQuantity` a `payment` crea un ciclo `cart` ↔ `payment` | La dependencia queda en una sola dirección: `cart` importa de `payment` y `payment` deja de importar de `cart`. Se verifica con `npm run build`, que falla ante un ciclo de módulos. |
| La SPEC 16 y esta tocan `auth.service.ts`, `file.service.ts` y `teacher-request.service.ts` | El orden es 15 → 16 → 17, y el merge de la 16 tiene que entrar antes de empezar esta. Si se invierte, los conflictos caen sobre los `catchError` de esos tres servicios, que es donde las dos specs escriben. |
| Mover la construcción del payload de checkout al mapper cambia el body sin que nadie lo note, y el pago falla en MercadoPago | El literal (`checkout-form-state.ts:238-253`, reverificado) se mueve **tal cual**, sin reordenar ni renombrar campos, y el criterio de aceptación exige comparar el `POST orders/` en Network contra el anterior. El paso 4 va antes del borrado de muerto y de tocar opcionalidades, en su propio commit, así que si el pago se rompe hay un solo commit sospechoso. *(El borrador decía "después del borrado de muerto"; el orden del plan es 4 → 5 → 6.)* |
| Borrar `@interfaces/*` de `tsconfig.json` deja un import sin resolver que el IDE autocompleta igual | Los siete imports se reapuntan **antes** de sacar la entrada, no después: en ese orden el `npm run build` del paso 8 falla ante cualquiera que haya quedado. El alias no tiene consumidores fuera de `src/app`. |

## Lo que esta spec **no** hace

- **Cambiar la opcionalidad o la nullability de ningún campo, ni tocar ninguna defensa `??` de ningún
  mapper.** Eso es la SPEC 21.
- Reubicar la unión a `file` ni ajustar sus valores a `'image' | 'video' | 'document'` (SPEC 21, Scope B).
- Corregir los paths de `deleteFile` / `deleteCourseThumbnail`, ni ninguna de las rutas que el frontend
  llama y el backend no expone (documentadas en la SPEC 21).
- Mover los mappers a su feature.
- Partir `LessonResponseDto` en respuesta + request.
- Verificar `min_length` / `max_length` contra MercadoPago.
- Separar `TeacherExperienceLevel` en dos uniones.
- Agregar validación en runtime de los DTOs.
- Renombrar `shared/models/api.response.ts`.
- Revisar `@guards/*` ni `@mappers/*`. La única línea de `tsconfig.json` que se toca es el borrado de
  `@interfaces/*`.
- Barrels `index.ts` en los `models/`.
- Arreglar el target `ng test`.

Cada uno, si se necesita, va en su propia spec.
