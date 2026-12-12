// El sobre genérico de todo lo que llega del backend: lo pone `ApiResponse<T>`,
// que los servicios escriben completo en cada `http.get<...>()` para que el
// contrato se lea en el lugar donde se hace la request.
//
// Los DTOs concretos ya no viven acá: cada feature declara los suyos en su
// propio `models/<feature>.response.ts` (`@course/models/course.response`,
// `@lesson/models/lesson.response`, etc.).
//
// Nada de esos archivos se usa en un componente: todo pasa antes por su mapper
// en `src/app/mappers/`.
//
// Las fechas se tipan `string`: `JSON.parse` no construye `Date`. El único
// lugar que construye `Date` es el mapper.

export interface ApiResponse<T> {
  ok   : boolean;
  data : T;
}

// Las dos ramas de `HandlerResponses.handleError` mandan la misma forma
// `{ ok, status, error }`: la de `CustomError` con su mensaje, la de excepción no
// prevista con `error: 'Internal Server Error'`. El mensaje está siempre en `error`,
// nunca en `errorMessage`.
//
// Describe sólo las respuestas que pasaron por `handleError`. Las fallas que no
// llegan a su código —middleware que tira sin atrapar, error handler default de
// Express, 504 del proxy, CORS, usuario sin red— no traen este sobre, así que el
// único lugar que lee este tipo es `@utils/api-error`, que lo castea desde
// `HttpErrorResponse.error` contemplando que pueda ser `null`. Nadie lee `ok` ni
// `status` de acá: el status real se toma del `HttpErrorResponse`.
export interface ErrorResponse {
  ok      : boolean;
  status  : number;
  error   : string;
}

// `T` es el tipo de UN item de la página; `items` ya es la lista.
export interface PaginationResponseDto<T> {
  pages        : number;
  current_page : number;
  limit        : number;
  total        : number;
  next         : string | null;
  prev         : string | null;
  items        : T[];
}

export type PaginationResponse<T> = ApiResponse<PaginationResponseDto<T>>;
