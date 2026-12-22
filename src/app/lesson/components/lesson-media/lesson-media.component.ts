import { Component, computed, ElementRef, input, output, viewChild } from '@angular/core';

import type { ResourceValidTypes } from '@file/models/file.model';
import { LessonPopulated } from '@lesson/models/lesson.model';
import { LoaderComponent } from '@shared/components/loader/loader.component';
import { VjsPlayerComponent } from '@shared/components/vjs-player/vjs-player.component';

/**
 * El `type` que video.js necesita en cada fuente. Se deriva de la extensión porque el
 * backend no manda mimetype: `FileResponseDto` trae `extension` y nada más.
 */
const VIDEO_MIME_BY_EXTENSION : Record<string, string> = {
    mp4  : 'video/mp4',
    m4v  : 'video/mp4',
    mov  : 'video/mp4',
    webm : 'video/webm',
    ogv  : 'video/ogg',
    ogg  : 'video/ogg',
    m3u8 : 'application/x-mpegURL',
};

// Es el formato que sube todo el catálogo hoy, y video.js igual reconoce el códec
// real al abrir el archivo: un `type` equivocado no rompe la reproducción, sólo le
// saca la pista para elegir entre varias fuentes (acá siempre hay una sola).
const DEFAULT_VIDEO_MIME = 'video/mp4';

/**
 * Marco del contenido de la lección: decide qué visor usar según el `resource_type`
 * del archivo.
 *
 * El `@switch` **no sirve para exhaustividad**: `ResourceValidTypes` es más ancha que
 * el contrato a propósito (`file/models/file.model.ts:9`), así que el `@default` es
 * obligatorio y no asume nada — cubre `'document'`, el `resource_type` en `null` y
 * cualquier valor que el backend empiece a mandar sin avisar.
 *
 * El overlay de fin de video entra por `<ng-content>`: tiene que quedar *dentro* del
 * marco para taparlo, pero quién lo muestra y cuándo lo decide la página.
 */
@Component({
  selector: 'app-lesson-media',
  templateUrl: './lesson-media.component.html',
  styleUrl: './lesson-media.component.scss',
  imports: [ LoaderComponent , VjsPlayerComponent ],
})
export class LessonMediaComponent {

  lesson = input<LessonPopulated | null>(null);
  isLoading = input<boolean>(false);
  hasError = input<boolean>(false);

  ended = output<void>();
  timeupdate = output<number>();

  private imageFrame = viewChild<ElementRef<HTMLElement>>('imageFrame');
  file = computed( () => this.lesson()?.file ?? null );
  resourceType = computed<ResourceValidTypes | null>( () => this.file()?.resource_type ?? null );
  mediaUrl = computed<string | null>( () => this.file()?.url ?? null );
  /**
   * Sin archivo —o con el archivo pero sin `url`, que el mapper deja en `null` cuando
   * la clave no viene— no hay nada que mostrar, y tampoco un placeholder de documento
   * honesto: su botón Descargar no tendría a dónde apuntar.
   */
  hasMedia = computed<boolean>( () => this.mediaUrl() !== null );
  /**
   * El nombre que se lee en el placeholder sale de la URL, que es lo único que llega:
   * el backend no manda el nombre original del archivo.
   */
  fileName = computed<string>( () => {
    const url = this.mediaUrl();
    if( !url ) return 'Material de la lección';

    const segment = decodeURIComponent( url.split('?')[0].split('/').pop() ?? '' ).trim();

    return segment.length > 0 ? segment : 'Material de la lección';
  });

  videoOptions = computed( () => ({
    fluid         : true,
    aspectRatio   : '16:9',
    autoplay      : true,
    playbackRates : [ 0.75 , 1 , 1.25 , 1.5 , 2 ],
    language      : 'es',
    // El `retroceder 10 s` del artboard. No hay botón de avanzar: en una clase que
    // se ve por primera vez, saltear para adelante no es lo que se busca.
    controlBar    : { skipButtons : { backward : 10 } },
    sources       : [{
      src  : this.mediaUrl() ?? '',
      type : this.videoMimeType(),
    }],
  }));

  private videoMimeType = computed<string>( () => {
    const extension = this.file()?.extension?.replace( /^\./ , '' ).toLowerCase();
    if( !extension ) return DEFAULT_VIDEO_MIME;

    return VIDEO_MIME_BY_EXTENSION[ extension ] ?? DEFAULT_VIDEO_MIME;
  });

  constructor() { }

  /**
   * Pantalla completa nativa sobre el `<figure>`, no un lightbox propio: es una línea
   * y el navegador ya resuelve el gesto de salida y la tecla Escape.
   */
  expandImage( ) : void {
    const frame = this.imageFrame()?.nativeElement;
    if( !frame ) return;

    // El navegador puede negarla (sin gesto del usuario, iframe sin permiso); que se
    // rechace no es un error que al alumno le sirva ver.
    void frame.requestFullscreen().catch( () => undefined );
  }

}
