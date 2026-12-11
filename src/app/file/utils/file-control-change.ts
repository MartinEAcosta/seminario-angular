import { FormControl } from '@angular/forms';
import { FilePreviewControl } from '@file/models/file-preview-control';
import { SelectedFile } from '@file/models/file.model';
import { INVALID_IMAGE_TYPE_MESSAGE, INVALID_MEDIA_TYPE_MESSAGE, isAllowedImageType, isAllowedMediaType, resourceTypeOf } from '@file/utils/allowed-media-type';

// Patrón único para los selectores de archivo de la app (avatar, portada del
// curso, medio de la lección): el File vive en un FormControl del feature y el
// preview (object URL) en un FilePreviewControl. La subida NO pasa acá: el
// endpoint `file/upload/single/:folder/:id_entity` necesita que la entidad ya
// exista, así que cada feature sube el archivo después de guardar.

export interface FileSelectionRules {
  maxBytes          : number;
  maxSizeMessage    : string;
  // Por defecto imagen o video (`isAllowedMediaType`).
  isAllowedType    ?: ( file : File ) => boolean;
  invalidTypeMessage ?: string;
}

const toMegabytes = ( bytes : number ) : number => Math.round( bytes / 1_000_000 );

// Reglas ya armadas para los dos casos de la app, así cada selector solo pasa
// su límite y el copy queda en un único lugar.
export const imageFileRules = ( maxBytes : number ) : FileSelectionRules => ({
  maxBytes,
  maxSizeMessage     : `La imagen supera los ${ toMegabytes( maxBytes ) } MB. Elegí una más liviana.`,
  isAllowedType      : isAllowedImageType,
  invalidTypeMessage : INVALID_IMAGE_TYPE_MESSAGE,
});

export const mediaFileRules = ( maxBytes : number ) : FileSelectionRules => ({
  maxBytes,
  maxSizeMessage     : `El archivo supera los ${ toMegabytes( maxBytes ) } MB. Elegí uno más liviano.`,
  isAllowedType      : isAllowedMediaType,
  invalidTypeMessage : INVALID_MEDIA_TYPE_MESSAGE,
});

export type FileSelectionResult =
  | { status : 'empty' }
  | { status : 'rejected' , message : string }
  | { status : 'accepted' , selected : SelectedFile };

// Lee el archivo del (change) de un <input type="file">, lo valida y, si pasa,
// lo guarda en el control y arma el preview. No muestra nada: el componente
// decide si el rechazo va por toast y con qué severidad
export function selectFileIntoControl(
  event   : Event,
  control : FormControl<File | null>,
  preview : FilePreviewControl,
  rules   : FileSelectionRules,
) : FileSelectionResult {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if( !file ) return { status : 'empty' };

  // Se valida antes de crear el object URL, así un rechazo no tiene nada que
  // liberar. Limpiar el input permite volver a elegir el MISMO archivo (si no,
  // 'change' no se dispara) y evita que muestre el nombre del rechazado
  // mientras el control conserva el anterior.
  const isAllowedType = rules.isAllowedType ?? isAllowedMediaType;
  if( !isAllowedType( file ) ){
    input.value = '';
    return { status : 'rejected' , message : rules.invalidTypeMessage ?? INVALID_MEDIA_TYPE_MESSAGE };
  }

  // El control también tiene `fileMaxSizeValidator`, pero un control inválido
  // solo deshabilita el guardado: sin este mensaje el usuario no sabe por qué.
  if( file.size > rules.maxBytes ){
    input.value = '';
    return { status : 'rejected' , message : rules.maxSizeMessage };
  }

  // `resourceTypeOf` en vez de un `as`: acá ya pasó la guarda de tipo, así que un
  // `null` sólo puede venir de una regla `isAllowedType` más permisiva que la
  // unión. Se rechaza en vez de inventar un `resource_type`, que es lo que hacía
  // el cast —y que el compilador no señalaba—.
  const mediaType = resourceTypeOf( file );
  if( mediaType === null ){
    input.value = '';
    return { status : 'rejected' , message : rules.invalidTypeMessage ?? INVALID_MEDIA_TYPE_MESSAGE };
  }

  const selected : SelectedFile = {
    file,
    previewURL : URL.createObjectURL( file ),
    mediaType,
  };
  applyFileControlChange( control , preview , selected );
  return { status : 'accepted' , selected };
}

// El <input type="file"> no está bindeado por formControlName (los navegadores
// no permiten setear [value] en type="file"), así que dirty/touched del control
// hay que marcarlos a mano acá en vez de que lo haga el ControlValueAccessor.
export function applyFileControlChange( control : FormControl<File | null>, preview : FilePreviewControl, selected : SelectedFile ) : void {
  control.setValue( selected.file );
  control.markAsDirty();
  control.markAsTouched();
  preview.setPreview( selected.previewURL );
}

export function clearFileControlChange( control : FormControl<File | null>, preview : FilePreviewControl ) : void {
  control.setValue( null );
  control.markAsDirty();
  control.markAsTouched();
  preview.reset();
}
