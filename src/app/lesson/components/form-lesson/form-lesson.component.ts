import { Component, inject, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { LessonService } from '@lesson/services/lesson.service';
import { FormErrorLabelComponent } from "@shared/components/form-error-label/form-error-label.component";
import { UserState } from '@user/state/user-state';
import { LessonMapper } from '@mappers/lesson.mapper';
import { CourseService } from '@course/services/course.service';
import { ToastService } from '@shared/services/toast/toast.service';
import { LessonFormState, MAX_LESSON_MEDIA_BYTES } from '@lesson/state/lesson-form/lesson-form-state';
import { FileService } from '@file/services/file.service';
import { selectFileIntoControl } from '@file/utils/file-control-change';

@Component({
  selector: 'app-form-lesson',
  imports: [ReactiveFormsModule, FormErrorLabelComponent],
  templateUrl: './form-lesson.component.html',
  styleUrl: './form-lesson.component.scss'
})
export class FormLessonComponent {

  private router = inject(Router);

  public userState = inject(UserState);
  public courseService = inject(CourseService);
  public lessonService = inject(LessonService);
  public lessonFormState = inject(LessonFormState);
  private toastService = inject(ToastService);
  private fileService = inject(FileService);

  idCourse = input.required<string>();

  saved = output<void>();
  cancelled = output<void>();

  constructor() { }

  public onSaveLesson = () => {
    this.lessonFormState.lessonForm.markAllAsTouched();
    if( !this.lessonFormState.lessonForm.valid ) return;

    const uid = this.userState.id();
    if( !uid ) return;

    const dto = LessonMapper.mapToCreateLessonDto( this.lessonFormState.lessonForm );
    const lessonDto = {
      ...dto,
      id : this.lessonFormState.lessonSelected()?.id,
      id_course : this.idCourse(),
      id_file : this.lessonFormState.lessonSelected()?.file.id_file ?? undefined,
    };

    this.lessonService.saveLesson( lessonDto ).subscribe({
      next  : ( lesson ) => this.uploadMedia( lesson.id ?? lessonDto.id ),
      error : () => this.toastService.showError('No pudimos guardar la lección. Probá de nuevo.'),
    });
  }

  onMediaSelected( event : Event ) : void {
    const result = selectFileIntoControl( event , this.lessonFormState.mediaControl , this.lessonFormState.mediaPreview , {
      maxBytes       : MAX_LESSON_MEDIA_BYTES,
      maxSizeMessage : 'El archivo supera los 50 MB. Elegí uno más liviano.',
    });

    if( result.status === 'rejected' ){
      this.toastService.showWarning( result.message );
      return;
    }

    if( result.status === 'accepted' ){
      const type = result.selected.mediaType;
      this.lessonFormState.setTypeMedia( type === 'image' || type === 'video' ? type : null );
    }
  }

  // Igual que el avatar y la portada: el medio se sube cuando la lección ya
  // tiene id. Si la subida falla, la lección igual quedó guardada.
  private uploadMedia = ( idLesson : string | undefined ) : void => {
    const file = this.lessonFormState.mediaControl.value;

    if( !file || !idLesson ){
      this.finishSave();
      return;
    }

    this.fileService.uploadFile( 'lesson' , idLesson , file ).subscribe({
      next  : () => this.finishSave(),
      error : () => {
        this.toastService.showWarning('La lección se guardó, pero no pudimos subir el archivo.');
        this.finishSave();
      },
    });
  }

  private finishSave = () : void => {
    this.lessonFormState.clearMediaSelection();
    this.saved.emit();
  }

  onCancel = () => {
    this.cancelled.emit();
  }

}
