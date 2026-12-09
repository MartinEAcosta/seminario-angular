import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { EnrollmentService } from '@enrollment/services/enrollment.service';
import { LessonPopulated } from '@lesson/models/lesson.model';
import { LessonService } from '@lesson/services/lesson.service';

@Injectable({
  providedIn: 'root',
})
export class LessonState {

  private lessonService = inject(LessonService);
  private enrollmentService = inject(EnrollmentService);

  // Los dos caminos son excluyentes: o la URL trae `:id_lesson` y se pide esa
  // lección puntual, o no la trae y el backend decide cuál retomar. Cada loader
  // apaga el id del otro, así nunca quedan los dos resources vivos a la vez.
  private requestedLessonId = signal<string | undefined>(undefined);
  private resumeEnrollmentId = signal<string | undefined>(undefined);

  lessonResource = rxResource({
    params: () => this.requestedLessonId(),
    stream: ( { params : id } ) => this.lessonService.getLessonPopulatedById( id ),
  });

  resumeResource = rxResource({
    params: () => this.resumeEnrollmentId(),
    stream: ( { params : id_enrollment } ) => this.enrollmentService.getResumeLessonForEnrollment( id_enrollment ),
  });

  // Vista unificada para el visualizador: no le importa por cuál de los dos
  // caminos llegó la lección.
  public selectedLesson = computed<LessonPopulated | null>( () =>
    this.requestedLessonId()
      ? this.lessonResource.value() ?? null
      : this.resumeResource.value()?.lesson ?? null
  );

  public isLoadingLesson = computed<boolean>( () =>
    this.requestedLessonId()
      ? this.lessonResource.isLoading()
      : this.resumeResource.isLoading()
  );

  public error = computed( () =>
    this.requestedLessonId()
      ? this.lessonResource.error()
      : this.resumeResource.error()
  );

  // Sólo llegan por el camino `resume`: el endpoint de lección suelta no los
  // trae, así que por `:id_lesson` quedan en su valor neutro.
  public isCourseCompleted = computed<boolean>( () => this.resumeResource.value()?.is_course_completed ?? false );
  public position = computed( () => this.resumeResource.value()?.position ?? null );

  constructor() {}

  loadLesson( id_lesson : string ) : void {
    this.resumeEnrollmentId.set( undefined );
    this.requestedLessonId.set( id_lesson );
  }

  loadResumeLesson( id_enrollment : string ) : void {
    this.requestedLessonId.set( undefined );
    this.resumeEnrollmentId.set( id_enrollment );
  }
}