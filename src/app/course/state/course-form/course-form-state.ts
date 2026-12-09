import { computed, inject, Injectable, signal } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';

import { Course } from '@course/models/course.model';
import { FilePreviewControl } from '@file/models/file-preview-control';
import { FormUtils } from '@utils/form-utils';

export const MAX_THUMBNAIL_BYTES = 5_000_000;

@Injectable({
  providedIn: 'root'
})
export class CourseFormState {

  private fb = inject(FormBuilder);

  courseForm : FormGroup = this.fb.group({
      title : [ '' , [ Validators.required,  Validators.minLength(6) ] ],
      description : [ '' , [ Validators.required,  Validators.minLength(6) ] ],
      id_category : [ '' , [ Validators.required ]],
      price : [ 0 , [ Validators.required , Validators.min(0) ] ],
      capacity : [ 5 , [ Validators.min(5) ] ],
      // Mismo patrón que el avatar: el File vive en el form y se sube después
      // de guardar el curso (el endpoint de subida necesita el id).
      thumbnail : this.fb.control<File | null>( null , [ FormUtils.fileMaxSizeValidator(MAX_THUMBNAIL_BYTES) ] ),
  });

  thumbnailPreview = new FilePreviewControl( );

  // Última versión persistida del curso en esta sesión de wizard.
  // null hasta que create hace su primer POST, o hasta que update carga el resolver.
  savedCourse = signal<Course | null>( null );

  // Derivado: id del curso ya persistido, o null si todavía no existe.
  courseId = computed( () => this.savedCourse()?.id ?? null );

  get thumbnailControl () : FormControl<File | null> {
    return this.courseForm.get('thumbnail') as FormControl<File | null>;
  }

  // Lo que se muestra: el archivo recién elegido gana sobre la portada guardada.
  thumbnailSrc = computed<string | null>( () =>
    this.thumbnailPreview.preview() || this.savedCourse()?.thumbnail_url || null
  );


  public reset () : void {
    this.courseForm.reset();
    this.thumbnailPreview.reset();
    this.setSavedCourse(null);
  }

  public patchValuesForm = ( course : Course ) : FormGroup => {
    this.courseForm.patchValue({
      title: course.title,
      description: course.description,
      id_category: course.id_category,
      price: course.price,
      capacity: course.capacity,
      thumbnail: null,
    });

    this.thumbnailPreview.reset();
    this.setSavedCourse(course);

    return this.courseForm;
  }

  // Tras subir la portada: el archivo ya es parte de `savedCourse`, así que el
  // control vuelve a vacío y el preview local se libera.
  public clearThumbnailSelection () : void {
    this.thumbnailControl.reset( null );
    this.thumbnailPreview.reset();
  }

  public setSavedCourse ( course : Course | null ) : void {
    this.savedCourse.set( course );
  }

}
