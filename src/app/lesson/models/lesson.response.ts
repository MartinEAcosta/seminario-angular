// Formas crudas que llegan del backend para lesson. Nada de este archivo se usa
// en un componente: todo pasa antes por `LessonMapper`.
//
// Las fechas se tipan `string`: `JSON.parse` no construye `Date`.

import type { ResourceValidTypes } from '@file/models/file.model';

export interface LessonResponseDto {
  id            : string;
  id_course     : string;
  id_module     : string;
  id_file      ?: string;
  title         : string;
  description   : string;
  lesson_number : number;
  uploaded_at   : string;
}

export interface LessonPopulatedResponseDto {
  id          : string;
  id_course   : string;
  id_module   : string;
  title       : string;
  description : string;
  file        : {
    id             : string | null;
    // `url` y `extension` pueden llegar con la clave ausente: ninguno es
    // `required` en el schema (`file.model.ts:25-27,40-42`) y el mapper los
    // copia sin `?? null`, así que un documento sin ellos pierde la clave.
    url           ?: string | null;
    // Siempre presente: el backend ya normaliza a `null` con su propio `??`
    // (`lesson.mapper.ts:27`). El tipo es más ancho que el contrato —el backend
    // sólo manda `'image'` o `'video'`— a cambio de tener una sola unión.
    resource_type  : ResourceValidTypes | null;
    extension     ?: string | null;
  } | null;
  lesson_number : number;
  uploaded_at   : string;
}
