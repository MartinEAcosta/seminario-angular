// Forma cruda que llega del backend para file. Nada de este archivo se usa en un
// componente: todo pasa antes por `FileMapper`.

import { ResourceValidTypes } from './file.model';

export interface FileResponseDto {
  id            : string;
  public_id     : string;
  folder        : string;
  size          : number;
  // Los tres pueden llegar con la clave ausente: ninguno es `required` en el
  // schema (`file.model.ts:25-27,40-48`) y `GET /file/:id` los copia sin
  // normalizar (`file.mapper.ts:5-15`), así que un `undefined` pierde la clave.
  // El DTO del backend los declara requeridos, pero su propio mapper no lo
  // garantiza — acá se tipa la realidad de runtime, no esa declaración.
  url          ?: string;
  extension    ?: string;
  resource_type?: ResourceValidTypes;
}
