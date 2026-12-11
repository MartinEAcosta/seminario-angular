
// El copy vive acá para que no quede repetido en cada llamador.
export const INVALID_MEDIA_TYPE_MESSAGE = 'Tipo de archivo no válido. Por favor, selecciona una imagen o un video.';

// Deriva el `resource_type` del mimetype sin afirmar nada: devuelve `null` para
// cualquier prefijo que no sepa clasificar, en vez de un `as` que lo haría pasar
// mintiendo. Es la única fuente de la regla — las dos `isAllowed*` la consultan.
//
// El tipo de retorno excluye `'document'` a propósito, aunque esté en la unión:
// ningún prefijo de mimetype lo produce. Un PDF es `'application'`, no
// `'document'`, así que mapearlo pediría una tabla explícita, no este split.
export const resourceTypeOf = ( file : File ) : 'image' | 'video' | null => {
  const kind = file.type.split('/')[0];
  return kind === 'image' || kind === 'video' ? kind : null;
};

export const isAllowedMediaType = ( file : File ) : boolean => resourceTypeOf( file ) !== null;

// Para los selectores que solo muestran una imagen (avatar, portada del curso).
export const INVALID_IMAGE_TYPE_MESSAGE = 'Tipo de archivo no válido. Por favor, selecciona una imagen.';

export const isAllowedImageType = ( file : File ) : boolean => resourceTypeOf( file ) === 'image';
