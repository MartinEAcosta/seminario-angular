import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CourseCurriculumState } from '@course/state/course-curriculum-state';
import { LoaderComponent } from '@shared/components/loader/loader.component';

/**
 * Índice del visualizador de lecciones.
 *
 * No recibe el temario por input: lo lee de `CourseCurriculumState`, que es la única
 * fuente de la pantalla (SPEC 20, decisión 1). Es el mismo criterio que
 * `modules-accordion`, que inyecta `EnrollmentState` en vez de recibirlo.
 *
 * Deliberadamente **no** es un `variant` de `list-of-content`: aquel es el temario
 * pre-compra de `course-page`, con candados y duración, y come `ModulePopulated`.
 */
@Component({
  selector: 'app-lesson-index',
  templateUrl: './lesson-index.component.html',
  styleUrl: './lesson-index.component.scss',
  imports: [ RouterLink , LoaderComponent ],
})
export class LessonIndexComponent {

  curriculumState = inject(CourseCurriculumState);

  /** Para armar el `routerLink` de cada fila: la ruta del visor va por inscripción. */
  id_enrollment = input.required<string>();

  /**
   * La lección que se está viendo. Es la que la página resolvió, no el parámetro de la
   * URL: entrando sin `:id_lesson` la elige el backend (`enrollments/:id/resume`), y
   * hasta que responde acá no hay fila actual ni módulo abierto.
   */
  id_lesson = input<string>();

  /** Abierto/colapsado lo decide la página, que es la que lo persiste. */
  isOpen = input<boolean>(true);
  toggle = output<void>();

  modules = computed( () => this.curriculumState.modulesWithStats() );
  completedCount = computed( () => this.curriculumState.completedCount() );
  totalLessons = computed( () => this.curriculumState.totalLessons() );

  // Entero: el ancho de la barra y el número que se lee al lado salen del mismo valor,
  // así un 41.6% no se muestra como "42%" en un lado y como otra cosa en el otro.
  progressPercent = computed<number>( () => Math.round( this.curriculumState.progressRatio() * 100 ) );

  private currentModuleId = computed<string | null>( () => {
    const id_lesson = this.id_lesson();
    if( !id_lesson ) return null;

    return this.curriculumState.moduleOfLesson( id_lesson )?.id ?? null;
  });

  /**
   * Módulos desplegados. El de la lección actual se abre solo cada vez que cambia, y lo
   * que el usuario abrió a mano sigue abierto: por eso es un `linkedSignal` sobre el
   * módulo actual y no un `computed`, que descartaría lo abierto a mano en cada
   * navegación.
   */
  private openModuleIds = linkedSignal<string | null, Set<string>>({
    source : () => this.currentModuleId(),
    computation : ( currentModuleId , previous ) => {
      const open = new Set( previous?.value ?? [] );
      if( currentModuleId ) open.add( currentModuleId );

      return open;
    },
  });

  constructor() { }

  isModuleOpen( id_module : string ) : boolean {
    return this.openModuleIds().has( id_module );
  }

  toggleModule( id_module : string ) : void {
    this.openModuleIds.update( open => {
      const next = new Set( open );
      if( !next.delete( id_module ) ) next.add( id_module );

      return next;
    });
  }

  isCurrent( id_lesson : string ) : boolean {
    return id_lesson === this.id_lesson();
  }

}
