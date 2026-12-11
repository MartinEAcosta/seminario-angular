
// Es más ancha que el contrato, a propósito: el backend sólo puede mandar `'image'`
// o `'video'` —el schema restringe con `enum: ["image","video"]` y la validación de
// mimetype rechaza con 400 cualquier otro prefijo— y `content_type` no existe allá
// en ninguna capa. `'document'` entra para que la misma unión tipe los dos campos
// el día que el backend acepte documentos. Consecuencia: **no sirve para
// exhaustividad**. Un `switch` sobre ella tiene ramas que hoy no ocurren, así que
// el `default` es obligatorio y no puede asumir nada.
export type ResourceValidTypes = 'image' | 'video' | 'document';

export type UploadFolder = 'course' | 'lesson' | 'user';

export interface SelectedFile {
    file : File,
    previewURL : string,
    mediaType : ResourceValidTypes;
}

export interface UploadedFile {
    id            : string,
    public_id     : string,
    folder        : string,
    url          ?: string | null,
    size          : number,
    // Opcionales por lo mismo que en `FileResponseDto`: el backend puede no
    // mandar la clave. Hoy nadie los lee — los tres llamadores de `uploadFile`
    // usan sólo `id` y `url`.
    extension    ?: string,
    resource_type?: ResourceValidTypes,
}