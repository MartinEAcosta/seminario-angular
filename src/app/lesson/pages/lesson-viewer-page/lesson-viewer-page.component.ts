import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CourseCurriculumState } from '@course/state/course-curriculum-state';
import { EnrollmentState } from '@enrollment/state/enrollment-state';
import { LessonIndexComponent } from '@lesson/components/lesson-index/lesson-index.component';
import { LessonState } from '@lesson/state/lesson-state';
import { LoaderComponent } from '@shared/components/loader/loader.component';
import { ToastService } from '@shared/services/toast/toast.service';
import { VjsPlayerComponent } from '@shared/components/vjs-player/vjs-player.component';

/** El índice abierto o cerrado sobrevive al reload */
const INDEX_OPEN_KEY = 'lesson-index-open';

@Component({
  selector: 'app-lesson-viewer-page',
  templateUrl: './lesson-viewer-page.component.html',
  styleUrl: './lesson-viewer-page.component.scss',
  imports: [ LessonIndexComponent , LoaderComponent , RouterLink , VjsPlayerComponent ],
})
export class LessonViewerPageComponent {

  enrollmentState = inject(EnrollmentState);
  lessonState = inject(LessonState);
  curriculumState = inject(CourseCurriculumState);
  private toastService = inject(ToastService);

  // Por el withComponentInputBinding() del router: ':id_enrollment' y, si la URL lo
  // trae, ':id_lesson'.
  id_enrollment = input<string>();
  id_lesson = input<string | undefined>();

  // Sólo el `true` explícito guardado cuenta como "colapsado": cualquier otra cosa
  // (clave ausente, JSON roto de una versión anterior) abre el índice, que es el
  // estado por defecto del diseño.
  isIndexOpen = signal<boolean>( localStorage.getItem( INDEX_OPEN_KEY ) !== 'false' );


  selectedLesson = computed( () => this.lessonState.selectedLesson() );
  isLoadingLesson = computed( () => this.lessonState.isLoadingLesson() );
  lessonError = computed( () => this.lessonState.error() );

  // El curriculum se pide por curso, y el curso lo sabe la inscripción. Además el
  // endpoint exige estar inscripto, así que el orden es inscripción → curriculum.
  id_course = computed<string | null>( () => this.enrollmentState.selectedEnrollment()?.course.id_course ?? null );

  currentLesson = computed( () => {
    const id_lesson = this.selectedLesson()?.id;
    if( !id_lesson ) return null;

    return this.curriculumState.lessonById( id_lesson );
  });

  currentModule = computed( () => {
    const id_lesson = this.selectedLesson()?.id;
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

  /**
   * El `Lección N de M` del breadcrumb es **dentro del módulo**, no sobre el curso
   * entero: en el artboard, la segunda lección de un módulo de cuatro dice "Lección 2
   * de 4". Se cuenta sobre el array del módulo y no con `lesson_number`, que es un
   * campo del autor y nada garantiza que sea contiguo ni que arranque en 1.
   */
  lessonNumberInModule = computed<number | null>( () => {
    const id_lesson = this.selectedLesson()?.id;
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
  }

  /**
   * Persiste acá y no en un `effect` sobre `isIndexOpen`: el único origen del cambio
   * es este método, así que el efecto sólo agregaba una escritura redundante al
   * entrar a la página. Si algún día algo más mueve la señal, tiene que persistir
   * también —o volver al efecto.
   */
  /**
   * Alterna el estado de la lección que se está viendo. El estado decide si va PUT o
   * DELETE según el `is_completed` que tiene en el curriculum; acá sólo se aporta el
   * `id_course` —que sale de la inscripción— y quién muestra el error.
   */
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

}
