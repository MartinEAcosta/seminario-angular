import { Component, effect, ElementRef, input, OnDestroy, OnInit, output, viewChild, ViewEncapsulation } from '@angular/core';
import videojs from 'video.js';
import Player from 'video.js/dist/types/player';

/**
 * El subconjunto de opciones de video.js que esta app usa.
 *
 * El paquete tipa `loadMercadoPago`-style sólo lo mínimo, así que las opciones se
 * declaran a mano, igual que los modelos de MercadoPago. Agregar una opción es
 * sumarla acá, no ensanchar a `any`.
 * Catálogo completo: https://videojs.com/guides/options
 */
export interface VjsPlayerOptions {
    fluid          : boolean;
    aspectRatio    : string;
    autoplay       : boolean;
    sources        : {
        src  : string,
        type : string,
    }[];
    language       : string;
    poster        ?: string;
    playbackRates ?: number[];
    controlBar    ?: {
        // Los botones de saltar no vienen en la barra por defecto: se piden por
        // opción y video.js arma el control con los segundos que se le pasen.
        skipButtons ?: {
            backward ?: number,
            forward  ?: number,
        },
    };
}

@Component({
  selector: 'app-vjs-player',
  templateUrl: './vjs-player.component.html',
  styleUrls: [ './vjs-player.component.scss' ],
  encapsulation: ViewEncapsulation.None,
})

export class VjsPlayerComponent implements OnInit, OnDestroy {
  target = viewChild.required<ElementRef>('target');

  options = input.required<VjsPlayerOptions>();

  /** El video llegó al final. Es lo que dispara el autoavance del visualizador. */
  ended = output<void>();

  /** Segundo actual de reproducción. */
  timeupdate = output<number>();

  player!: Player;

  // La fuente ya montada en el player. video.js construye el `<video>` una sola vez
  // en `ngOnInit`, así que cambiar de lección —misma instancia del componente, otra
  // URL— hay que aplicarlo a mano; sin esto el player se queda con el video anterior.
  private appliedSource : string | null = null;

  constructor( ) {
    effect( () => {
      const sources = this.options().sources;
      const source = sources[0]?.src ?? null;

      // En la primera corrida `appliedSource` ya es el de `ngOnInit`, así que no se
      // vuelve a montar lo que acaba de montarse (eso cortaría el autoplay).
      if( !this.player || source === this.appliedSource ) return;

      this.appliedSource = source;
      this.player.src( sources );
    });
  }

  ngOnInit() {
    this.player = videojs( this.target().nativeElement , this.options() );
    this.appliedSource = this.options().sources[0]?.src ?? null;

    this.player.on( 'ended' , () => this.ended.emit() );
    this.player.on( 'timeupdate' , () => this.timeupdate.emit( this.player.currentTime() ?? 0 ) );
  }

  // Dispose the player OnDestroy
  ngOnDestroy() {
    if (this.player) {
      this.player.dispose();
    }
  }
}
