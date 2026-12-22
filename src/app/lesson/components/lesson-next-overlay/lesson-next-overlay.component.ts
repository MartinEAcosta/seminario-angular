import { Component, computed, input, OnDestroy, OnInit, output, signal } from '@angular/core';

/** Los segundos del autoavance. El artboard muestra 5. */
const COUNTDOWN_SECONDS = 5;

// Perímetro del anillo: 2πr con el r del <circle> del template. Está acá y no
// calculado en el template porque el radio es una constante del SVG, no un dato.
const RING_RADIUS = 32;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Velo de fin de video: anuncia la próxima lección y avanza solo al terminar la
 * cuenta regresiva.
 *
 * Es el dueño del timer, no la página: el componente existe sólo mientras el velo se
 * muestra, así que cancelarlo es destruirlo y no queda ningún intervalo vivo.
 * `prefers-reduced-motion` apaga la animación del anillo pero **no** el timer: la
 * preferencia es sobre movimiento, no sobre comportamiento.
 *
 * No dibuja icono de tipo de la próxima lección (el artboard sí): el curriculum no
 * manda el `resource_type` de cada lección (SPEC 20, decisión 2).
 */
@Component({
  selector: 'app-lesson-next-overlay',
  templateUrl: './lesson-next-overlay.component.html',
  styleUrl: './lesson-next-overlay.component.scss',
})
export class LessonNextOverlayComponent implements OnInit, OnDestroy {

  nextLessonTitle = input.required<string>();

  /** `null` cuando la próxima lección no se pudo ubicar en un módulo. */
  moduleUnit = input<number | null>(null);

  /** Avanzar: lo dispara el botón y también el timer al llegar a cero. */
  go = output<void>();
  cancel = output<void>();

  private _remainingSeconds = signal<number>(COUNTDOWN_SECONDS);
  public remainingSeconds = computed<number>( () => this._remainingSeconds() );

  readonly ringRadius = RING_RADIUS;
  readonly ringCircumference = RING_CIRCUMFERENCE;

  /**
   * El anillo se vacía a medida que corre el tiempo. El salto es de un segundo entero
   * y la transición del `.scss` lo suaviza, así que no hace falta un rAF para que el
   * barrido se vea continuo.
   */
  public ringOffset = computed<number>( () =>
    RING_CIRCUMFERENCE * ( 1 - this._remainingSeconds() / COUNTDOWN_SECONDS )
  );

  private intervalId : ReturnType<typeof setInterval> | null = null;

  constructor() { }

  ngOnInit( ) : void {
    this.intervalId = setInterval( () => {
      const remaining = this._remainingSeconds() - 1;
      this._remainingSeconds.set( Math.max( remaining , 0 ) );

      if( remaining <= 0 ){
        this.clearTimer();
        this.go.emit();
      }
    } , 1000 );
  }

  ngOnDestroy( ) : void {
    this.clearTimer();
  }

  private clearTimer( ) : void {
    if( this.intervalId === null ) return;

    clearInterval( this.intervalId );
    this.intervalId = null;
  }

}
