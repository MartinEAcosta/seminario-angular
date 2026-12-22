import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { CourseCurriculum, CurriculumLesson, CurriculumModule } from '@course/models/course.model';
import { CourseService } from '@course/services/course.service';
import { EnrollmentService } from '@enrollment/services/enrollment.service';

/** Un módulo del temario con su `x/y vistas` ya contado. */
export interface CurriculumModuleView extends CurriculumModule {
  completedLessons : number;
  totalLessons     : number;
}

/**
 * Única fuente del visualizador de lecciones: índice, barra de progreso, `x/y vistas`
 * por módulo, `Lección N de M` y anterior/siguiente salen todos de
 * `GET /courses/:id_course/curriculum`, en una sola llamada
 */
@Injectable({
  providedIn: 'root',
})
export class CourseCurriculumState {

  private courseService = inject(CourseService);
  private enrollmentService = inject(EnrollmentService);

  // `undefined` y no `null`: con `null` el resource considera el parámetro válido y
  // pega a /courses/null/curriculum (mismo motivo que en `EnrollmentState`).
  private requestedCourseId = signal<string | undefined>(undefined);

  private _isUpdatingProgress = signal<boolean>(false);

  curriculumResource = rxResource({
    params : () => this.requestedCourseId(),
    stream : ( { params : id_course } ) => this.courseService.getCurriculumByCourseId( id_course ),
  });

  /**
   * `hasValue()` y no `value() ?? null`: con el resource en error —el 401 del
   * curriculum cuando el alumno no está inscripto— leer `value()` **tira**
   * `ResourceValueError`, y la excepción escapa por el `computed` hasta el template.
   */
  public curriculum = computed<CourseCurriculum | null>( () =>
    this.curriculumResource.hasValue() ? this.curriculumResource.value() : null
  );

  public isLoading = computed<boolean>( () => this.curriculumResource.isLoading() );
  public error = computed( () => this.curriculumResource.error() );

  /**
   * Sin temario no hay visor: cualquier error levanta el panel bloqueante de la
   * página. Incluye el `reload()` de reconciliación que dispara
   * `toggleLessonCompleted`, así que un fallo ahí interrumpe al alumno aunque el
   * `PUT` haya salido bien — es la decisión tomada: error ⇒ bloqueo, sin excepciones.
   */
  public isUnavailable = computed<boolean>( () => !!this.error() );

  /**
   * El motivo tal como lo cuenta el backend. `apiError` ya resolvió de dónde sale
   * —el `error` del sobre, o el texto propio de la operación si no hay ninguno
   * usable— así que acá no se vuelve a decidir nada.
   */
  public errorMessage = computed<string | null>( () => this.error()?.message ?? null );

  public modules = computed<CurriculumModule[]>( () => this.curriculum()?.modules ?? [] );
  public lessons = computed<CurriculumLesson[]>( () => this.modules().flatMap( module => module.lessons ) );
  private lessonByPosition = computed<Map<number, CurriculumLesson>>( () =>
    new Map( this.lessons().map( lesson => [ lesson.position , lesson ] ) )
  );
  private moduleByLessonId = computed<Map<string, CurriculumModule>>( () =>
    new Map( this.modules().flatMap( module => module.lessons.map( lesson => [ lesson.id , module ] as const ) ) )
  );

  /**
   * El total viene del payload y las completadas se derivan del árbol, a propósito:
   * `total_lessons` es el `size` de un Set del lado del backend (deduplica), mientras
   * que el conteo de completadas tiene que moverse con el update optimista. Las dos
   * cuentas coinciden igual — el backend marca `is_completed` con la misma lista
   * filtrada de la que sale `completed_count` (`enrollment-progress.ts:38-44`) —, así
   * que `completed_count` del payload nunca se lee y no hay dos verdades.
   */
  public totalLessons = computed<number>( () => this.curriculum()?.total_lessons ?? 0 );
  public completedCount = computed<number>( () => this.lessons().filter( lesson => lesson.is_completed ).length );

  public progressRatio = computed<number>( () => {
    const total = this.totalLessons();
    if( total === 0 ) return 0;

    return this.completedCount() / total;
  });

  public isCourseCompleted = computed<boolean>( () =>
    this.totalLessons() > 0 && this.completedCount() === this.totalLessons()
  );

  /** Lo que consume el índice: cada módulo con su `x/y vistas`. */
  public modulesWithStats = computed<CurriculumModuleView[]>( () =>
    this.modules().map( module => ({
      ...module,
      completedLessons : module.lessons.filter( lesson => lesson.is_completed ).length,
      totalLessons     : module.lessons.length,
    }))
  );

  public isUpdatingProgress = computed<boolean>( () => this._isUpdatingProgress() );

  constructor() { }

  loadCurriculum( id_course : string ) : void {
    this.requestedCourseId.set( id_course );
  }

  /** Reintento manual del panel de error, para no exponer el resource al template. */
  retry( ) : void {
    this.curriculumResource.reload();
  }

  /** La lección en una posición del aplanado, o `null` fuera de rango (los extremos). */
  lessonAt( position : number ) : CurriculumLesson | null {
    return this.lessonByPosition().get( position ) ?? null;
  }

  lessonById( id_lesson : string ) : CurriculumLesson | null {
    return this.lessons().find( lesson => lesson.id === id_lesson ) ?? null;
  }

  /** El módulo al que pertenece una lección: de acá sale el `Módulo N · Título` del breadcrumb. */
  moduleOfLesson( id_lesson : string ) : CurriculumModule | null {
    return this.moduleByLessonId().get( id_lesson ) ?? null;
  }

  /**
   * Marca o desmarca según el estado que la lección tiene **ahora**.
   *
   * Los dos endpoints son estrictamente no idempotentes —marcar algo ya completado
   * devuelve 400 (`mark-lesson-as-completed.ts:39-40`) y desmarcar algo no completado
   * también (`unmark-lesson-as-completed.ts:37-38`)—, así que el guard de
   * `isUpdatingProgress` no es cosmético: sin él, dos clicks seguidos mandan la misma
   * operación dos veces y la segunda falla.
   *
   * El optimista toca sólo `is_completed` de esa lección; `completedCount` y
   * `progressRatio` se mueven solos porque se derivan de ahí. La reconciliación es un
   * `reload()`: el servidor es el que manda, y mientras recarga el resource conserva el
   * valor anterior, así que no parpadea.
   */
  toggleLessonCompleted( id_course : string , id_lesson : string , onError ?: ( message : string ) => void ) : void {
    if( this._isUpdatingProgress() ) return;

    const lesson = this.lessonById( id_lesson );
    if( !lesson ) return;

    const wasCompleted = lesson.is_completed;

    this._isUpdatingProgress.set( true );
    this.patchLessonCompleted( id_lesson , !wasCompleted );

    const request = wasCompleted
      ? this.enrollmentService.unmarkLessonAsCompleted( id_course , id_lesson )
      : this.enrollmentService.markLessonAsCompleted( id_course , id_lesson );

    request.subscribe({
      next : () => {
        this._isUpdatingProgress.set( false );
        // La respuesta trae la inscripción entera, pero el que tiene el árbol con los
        // tildes es el curriculum: se recarga en vez de traducir una cosa en la otra.
        this.curriculumResource.reload();
      },
      error : ( requestError : Error ) => {
        this.patchLessonCompleted( id_lesson , wasCompleted );
        this._isUpdatingProgress.set( false );
        onError?.( requestError.message );
      },
    });
  }

  /**
   * Reescribe `is_completed` de una lección sobre el valor del resource.
   *
   * `ResourceRef.value` es una `WritableSignal`, así que el update local es legítimo y
   * no hace falta duplicar el árbol en una señal aparte. Se rearma inmutable para que
   * los `computed` de arriba recalculen.
   */
  private patchLessonCompleted( id_lesson : string , is_completed : boolean ) : void {
    this.curriculumResource.update( current => {
      if( !current ) return current;

      return {
        ...current,
        modules : current.modules.map( module => ({
          ...module,
          lessons : module.lessons.map( lesson =>
            lesson.id === id_lesson
              ? { ...lesson , is_completed }
              : lesson
          ),
        })),
      };
    });
  }

}
