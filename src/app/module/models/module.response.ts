// Formas crudas que llegan del backend para module. Nada de este archivo se usa
// en un componente: todo pasa antes por `ModuleMapper`.

import type { ResourceValidTypes } from '@file/models/file.model';

export interface ModuleResponseDto {
  id        : string;
  id_course : string;
  title     : string;
  unit      : number;
  lessons   : string[];
}

// `content_type` y `duration_minutes` son opcionales: el backend no los manda en
// ninguna capa —la lección anidada es sólo `{ id, title, lesson_number }`
// (`module.response.dto.ts:11-22`)— así que hoy llegan siempre ausentes y el
// mapper los resuelve a `null`. El tipo describe un contrato previsto, no uno
// cumplido.
export interface ModulePopulatedResponseDto {
  id        : string;
  id_course : string;
  title     : string;
  unit      : number;
  lessons   : {
    id                : string;
    title             : string;
    content_type     ?: ResourceValidTypes | null;
    duration_minutes ?: number | null;
  }[];
}
