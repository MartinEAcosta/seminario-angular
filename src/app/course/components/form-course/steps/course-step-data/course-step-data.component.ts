import { Component, inject } from '@angular/core';
import { NgClass } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { UserState } from '@user/state/user-state';
import { FileService } from '@file/services/file.service';
import { ToastService } from '@shared/services/toast/toast.service';
import { FormErrorLabelComponent } from '@shared/components/form-error-label/form-error-label.component';
import { BtnRemoveComponent } from '@shared/components/btns/btn-remove/btn-remove.component';
import { CategorySelectComponent } from '@category/components/category-select/category-select.component';
import { ThumbnailSelectorComponent } from '@course/components/thumbnail-selector/thumbnail-selector.component';
import { CourseFormState } from '@course/state/course-form/course-form-state';
import { CourseService } from '@course/services/course.service';
import { Course } from '@course/models/course.model';
import { CourseMapper } from '@mappers/course.mapper';

@Component({
  selector: 'app-course-step-data',
  templateUrl: './course-step-data.component.html',
  styleUrl: './course-step-data.component.scss',
  imports: [
    ReactiveFormsModule, NgClass, FormErrorLabelComponent,
    ThumbnailSelectorComponent, BtnRemoveComponent, CategorySelectComponent,
  ],
})
export class CourseStepDataComponent {

  private router = inject(Router);
  private activatedRoute = inject(ActivatedRoute);
  private userState = inject(UserState);
  private courseService = inject(CourseService);
  private toastService = inject(ToastService);

  private fileService = inject(FileService);
  public courseFormState = inject(CourseFormState);

  onSubmit = ( ) : void => {
    this.courseFormState.courseForm.markAllAsTouched();
    if( !this.courseFormState.courseForm.valid ) return;

    const uid = this.userState.id();
    if( !uid ) return;

    const savedCourse = this.courseFormState.savedCourse();
    const dto = CourseMapper.mapToCourseDto( this.courseFormState.courseForm , true );
    const isCreating = !savedCourse;

    if( savedCourse ){
      dto.id = savedCourse.id;
      // La portada solo la asigna /file; se reenvía la actual para no pisarla.
      dto.id_file = savedCourse.id_file ?? undefined;
      dto.thumbnail_url = savedCourse.thumbnail_url ?? undefined;
    }

    this.courseService.saveCourse( dto ).subscribe({
      next  : ( course ) => this.uploadThumbnail( course , isCreating ),
      error : () => this.toastService.showError(
        isCreating ? 'No pudimos crear el curso. Probá de nuevo.' : 'No pudimos guardar los cambios. Probá de nuevo.'
      ),
    });
  }

  // Igual que el avatar del perfil: la portada se sube recién cuando el curso
  // tiene id. Si la subida falla el curso igual quedó guardado, así que se
  // registra como guardado (reintentar no lo duplica) y se avisa con warning.
  private uploadThumbnail = ( course : Course , isCreating : boolean ) : void => {
    const file = this.courseFormState.thumbnailControl.value;

    if( !file ){
      this.finishSave( course , isCreating );
      return;
    }

    this.fileService.uploadFile( 'course' , course.id , file ).subscribe({
      next  : ( uploaded ) => this.finishSave(
        { ...course , id_file : uploaded.id , thumbnail_url : uploaded.url ?? course.thumbnail_url },
        isCreating,
      ),
      error : () => {
        this.courseFormState.setSavedCourse( course );
        this.toastService.showWarning('El curso se guardó, pero no pudimos subir la portada.');
      },
    });
  }

  private finishSave = ( course : Course , isCreating : boolean ) : void => {
    this.courseFormState.setSavedCourse( course );
    this.courseFormState.clearThumbnailSelection();

    if( isCreating ){
      this.router.navigate( ['../content'] , { relativeTo : this.activatedRoute } );
      return;
    }
    this.toastService.showSuccess('Cambios guardados.');
  }

  onRemoveCourse = ( course : Course ) : void  => {
    if( course.id_owner === this.userState.id() ){
      this.courseService.deleteCourse( course.id )
                            .subscribe({
                                next : ( isCourseDeleted ) => {
                                  if( isCourseDeleted ) {
                                    this.courseFormState.reset();
                                    this.router.navigateByUrl('/');
                                  }
                                },
                                error : () => this.toastService.showError('No pudimos eliminar el curso. Probá de nuevo.'),
                            });
    }
  }

  onCancel = ( ) : void => {
    if( this.courseFormState.courseForm.dirty ){
      if( !window.confirm('¿Salir sin guardar los cambios?') ) return;
    }
    this.router.navigateByUrl('/');
  }

}
