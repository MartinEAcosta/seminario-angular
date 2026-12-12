// Única lectura del sobre de error del backend en toda la app.
//
// `HttpClient` envuelve cualquier respuesta no-2xx y cualquier falla de red en un
// `HttpErrorResponse`, cuyo `.error` es el body ya deserializado. El mensaje vive en
// la clave `error` de ese body —no `errorMessage`—, porque así lo serializan las dos
// ramas de `HandlerResponses.handleError` del backend: `{ ok, status, error }`, con
// `error: 'Internal Server Error'` en la rama de excepción no prevista.
//
// Los chequeos de `readApiErrorMessage` no son defensa de más: cubren las fallas que
// nunca pasaron por `handleError` y por lo tanto no tienen ese sobre —un throw sin
// atrapar en un middleware, el error handler default de Express devolviendo HTML, un
// 504 del proxy, CORS, el usuario sin red—. Ahí `.error` es un `ProgressEvent`, texto
// suelto o `null`, y leerle `.error` directo tira "Cannot read properties of null"
// adentro del `catchError`, que se come el error original. Esas fallas no se pueden
// arreglar en el backend: ocurren antes de que su código corra.
//
// `auth/utils/auth-error-message.ts` construye sobre esto: agrega el ruteo por status
// (anti-enumeración de cuentas) que es propio de los flujos de sesión, y delega acá la
// lectura del body.
//
// El fallback es obligatorio a propósito: la rama 500 manda 'Internal Server Error',
// que no es un texto para mostrarle a nadie, así que cada operación aporta el suyo.

import { HttpErrorResponse } from '@angular/common/http';
import { catchError, Observable, OperatorFunction, throwError } from 'rxjs';

import type { ErrorResponse } from '@shared/models/api.response';

/**
 * Saca el mensaje mostrable del error de una request, o `null` si no hay ninguno
 * usable.
 *
 * Acepta `unknown` porque un `catchError` recibe también los errores que tira el
 * propio `pipe()` —un `TypeError` de un mapper, por ejemplo—, no sólo los
 * `HttpErrorResponse`. Por eso el `instanceof` vive acá y no en cada llamador.
 */
export const readApiErrorMessage = ( err : unknown ) : string | null => {
    if( !( err instanceof HttpErrorResponse ) ) return null;

    const body : ErrorResponse | string | null = err.error;

    // Cuando la respuesta no es JSON (404 de ruta de Express, error de proxy) el
    // body llega como string. Se acepta solo si parece un mensaje y no una página
    // HTML de error, que sería peor que el copy del front.
    if( typeof body === 'string' ){
        const trimmed = body.trim();
        const looksLikeMessage = trimmed.length > 0 && trimmed.length <= 200 && !trimmed.includes('<');
        return looksLikeMessage ? trimmed : null;
    }

    // El `trim()` importa: un `error: ''` del backend pasaría un `??` y dejaría un
    // `Error` con mensaje vacío, que es peor que el fallback de la operación.
    const message = body?.error;
    return typeof message === 'string' && message.trim().length > 0 ? message : null;
};

/**
 * Traduce el error de una request en un `Error` con un mensaje mostrable.
 *
 * Relanza siempre: devuelve `Observable<never>`, así que `T | never` colapsa a `T` y
 * el operador entra en cualquier `pipe()` sin ensanchar el tipo del stream ni tocar
 * la firma del método. Los casos que en vez de relanzar *recuperan* —devolver una
 * página vacía, un `of(false)`— necesitan su propio `catchError`: este operador no
 * sirve ahí.
 *
 * @param fallbackMessage Texto para la UI cuando el backend no manda uno usable.
 */
export function apiError<T>( fallbackMessage : string ) : OperatorFunction<T, T> {
    return catchError<T, Observable<never>>( ( err : unknown ) =>
        throwError( () => new Error( readApiErrorMessage( err ) ?? fallbackMessage ) )
    );
}
