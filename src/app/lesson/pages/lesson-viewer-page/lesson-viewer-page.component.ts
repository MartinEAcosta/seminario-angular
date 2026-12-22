import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { CourseCurriculumState } from '@course/state/course-curriculum-state';
import { EnrollmentState } from '@enrollment/state/enrollment-state';
import { LessonIndexComponent } from '@lesson/components/lesson-index/lesson-index.component';
import { LessonMediaComponent } from '@lesson/components/lesson-media/lesson-media.component';
import { LessonNextOverlayComponent } from '@lesson/components/lesson-next-overlay/lesson-next-overlay.component';
import { LessonState } from '@lesson/state/lesson-state';
import { LoaderComponent } from '@shared/components/loader/loader.component';
import { ToastService } from '@shared/services/toast/toast.service';

/** El índice abierto o cerrado sobrevive al reload */
const INDEX_OPEN_KEY = 'lesson-index-open';

@Component({
  selector: 'app-lesson-viewer-page',
  templateUrl: './lesson-viewer-page.component.html',
  styleUrl: './lesson-viewer-page.component.scss',
  imports: [ LessonIndexComponent , LessonMediaComponent , LessonNextOverlayComponent , LoaderComponent , RouterLink ],
})
export class LessonViewerPageComponent {

  enrollmentState = inject(EnrollmentState);
  lessonState = inject(LessonState);
  curriculumState = inject(CourseCurriculumState);
  private toastService = inject(ToastService);
  private router = inject(Router);

  // Por el withComponentInputBinding() del router: ':id_enrollment' y, si la URL lo
  // trae, ':id_lesson'.
  id_enrollment = input<string>();
  id_lesson = input<string | undefined>();

  // Sólo el `true` explícito guardado cuenta como "colapsado": cualquier otra cosa
  // (clave ausente, JSON roto de una versión anterior) abre el índice, que es el
  // estado por defecto del diseño.
  isIndexOpen = signal<boolean>( localStorage.getItem( INDEX_OPEN_KEY ) !== 'false' );

  /** El velo de fin de video. Sólo se muestra si hay próxima lección. */
  isNextOverlayVisible = signal<boolean>(false);


  selectedLesson = computed( () => this.lessonState.selectedLesson() );

  // Por el id y no por el objeto: lo que sigue sólo tiene que recalcular cuando la
  // lección *cambia*, no cuando el resource devuelve otra instancia de la misma.
  private currentLessonId = computed<string | null>( () => this.selectedLesson()?.id ?? null );

  isLoadingLesson = computed( () => this.lessonState.isLoadingLesson() );
  lessonError = computed( () => this.lessonState.error() );

  // El curriculum se pide por curso, y el curso lo sabe la inscripción. Además el
  // endpoint exige estar inscripto, así que el orden es inscripción → curriculum.
  id_course = computed<string | null>( () => this.enrollmentState.selectedEnrollment()?.course.id_course ?? null );

  currentLesson = computed( () => {
    const id_lesson = this.currentLessonId();
    if( !id_lesson ) return null;

    return this.curriculumState.lessonById( id_lesson );
  });

  currentModule = computed( () => {
    const id_lesson = this.currentLessonId();
    if( !id_lesson ) return null;

    return this.curriculumState.moduleOfLesson( id_lesson );
  });

  /**
   * Anterior y siguiente son `position ± 1` sobre el aplanado del curso, que es el
   * orden que fijó el backend. Cruzan módulos solos: la posición es global, así que
   * la última lección de un módulo tiene como siguiente la primera del que sigue.
   * `null` en los extremos, y es lo que deshabilita cada botón.
   */
  prevLesson = computed( () => {
    const position = this.currentLesson()?.position;

    return position === undefined ? null : this.curriculumState.lessonAt( position - 1 );
  });

  nextLesson = computed( () => {
    const position = this.currentLesson()?.position;

    return position === undefined ? null : this.curriculumState.lessonAt( position + 1 );
  });

  /** El `Módulo N` que el velo de fin de video muestra bajo el título de la próxima. */
  nextLessonModule = computed( () => {
    const next = this.nextLesson();
    if( !next ) return null;

    return this.curriculumState.moduleOfLesson( next.id );
  });

  /**
   * El `Lección N de M` del breadcrumb es **dentro del módulo**, no sobre el curso
   * entero: en el artboard, la segunda lección de un módulo de cuatro dice "Lección 2
   * de 4". Se cuenta sobre el array del módulo y no con `lesson_number`, que es un
   * campo del autor y nada garantiza que sea contiguo ni que arranque en 1.
   */
  lessonNumberInModule = computed<number | null>( () => {
    const id_lesson = this.currentLessonId();
    const module = this.currentModule();
    if( !id_lesson || !module ) return null;

    const index = module.lessons.findIndex( lesson => lesson.id === id_lesson );

    return index === -1 ? null : index + 1;
  });

  constructor( ) {
    effect( () => {
      const id_enrollment = this.id_enrollment();
      if( id_enrollment ) this.enrollmentState.loadEnrollment( id_enrollment );
    });

    effect( () => {
      // Sin `:id_lesson` en la URL el backend elige cuál retomar.
      const id_lesson = this.id_lesson();
      const id_enrollment = this.id_enrollment();

      if( id_lesson ) this.lessonState.loadLesson( id_lesson );
      else if( id_enrollment ) this.lessonState.loadResumeLesson( id_enrollment );
    });

    effect( () => {
      const id_course = this.id_course();
      if( id_course ) this.curriculumState.loadCurriculum( id_course );
    });

    // Cambiar de lección baja el velo: si se navegó desde el índice o desde
    // `Anterior` mientras corría la cuenta regresiva, el velo anunciaba una próxima
    // lección que ya no es la que sigue.
    effect( () => {
      this.currentLessonId();
      this.isNextOverlayVisible.set( false );
    });
  }


  toggleCompleted( ) : void {
    const id_course = this.id_course();
    const id_lesson = this.selectedLesson()?.id;
    if( !id_course || !id_lesson ) return;

    this.curriculumState.toggleLessonCompleted(
      id_course,
      id_lesson,
      message => this.toastService.showError( message ),
    );
  }

  toggleIndex( ) : void {
    this.isIndexOpen.update( isOpen => !isOpen );
    localStorage.setItem( INDEX_OPEN_KEY , String( this.isIndexOpen() ) );
  }

  /**
   * Fin del video: marca la lección y levanta el velo del autoavance.
   *
   * Las dos cosas son independientes —se marca igual aunque sea la última lección del
   * curso, que es cuando no hay velo— y el orden no importa: marcar recarga el
   * curriculum, que no toca ni la lección actual ni cuál es la próxima.
   */
  onVideoEnded( ) : void {
    this.markCurrentAsSeen();

    if( this.nextLesson() ) this.isNextOverlayVisible.set( true );
  }

  private markCurrentAsSeen( ) : void {
    const lesson = this.currentLesson();
    if( !lesson || lesson.is_completed ) return;

    this.toggleCompleted();
  }

  goToNextLesson( ) : void {
    const next = this.nextLesson();
    const id_enrollment = this.id_enrollment();
    if( !next || !id_enrollment ) return;

    this.isNextOverlayVisible.set( false );
    this.router.navigate([ '/enrollment' , id_enrollment , 'lesson' , next.id ]);
  }

  dismissNextOverlay( ) : void {
    this.isNextOverlayVisible.set( false );
  }

}
