import { computed, inject, Injectable, signal } from '@angular/core';
import { FormBuilder, FormControl, Validators } from '@angular/forms';
import { LessonContentType, LessonPopulated } from '../../models/lesson.model';
import { FilePreviewControl } from '@file/models/file-preview-control';
import { FormUtils } from '@utils/form-utils';

// Por debajo del límite de express-fileupload en el backend (50 MiB). Sin `abortOnLimit` allá, un
// archivo más grande se sube truncado sin error, así que el corte va acá.
export const MAX_LESSON_MEDIA_BYTES = 50_000_000;

@Injectable({
  providedIn: 'root'
})
export class LessonFormState {

  private fb = inject(FormBuilder);
  public lessonForm = this.fb.nonNullable.group({
      title : [ '' , [ Validators.required,  Validators.minLength(6) ] ],
      description : [ '' , [ Validators.required,  Validators.minLength(6) ] ],
      id_module : [ '' , [ Validators.required ] ],
      lesson_number : [ 0 , [ Validators.required , Validators.min(0) ] ],
      // Mismo patrón que el avatar y la portada: el File vive en el form y se
      // sube después de guardar la lección (el endpoint necesita el id).
      media : this.fb.control<File | null>( null , [ FormUtils.fileMaxSizeValidator(MAX_LESSON_MEDIA_BYTES) ] ),
  });

  public lessons = signal<LessonPopulated[]>([]);
  public lessonSelected = signal<LessonPopulated | null>( null );

  // `tempMedia` es la URL del medio ya guardado; `mediaPreview` el archivo
  // recién elegido, que gana al mostrarse.
  public tempMedia = signal<string | null>(null);
  public mediaPreview = new FilePreviewControl( );
  public mediaSrc = computed<string | null>( () => this.mediaPreview.preview() || this.tempMedia() );
  public typeMedia = signal<LessonContentType | null>(null);
  public isLessonFormVisible = signal<boolean>( false );
  public isModulePopUpVisible = signal<boolean>( false );
  public hiddenLessonIds = signal<Set<string>>(new Set());

  public reset () : void  {
    this.lessons.set([]);
    this.lessonForm.reset();
    this.clearMediaSelection();
    this.tempMedia.set(null);
    // `typeMedia` y `lessonSelected` también se limpian: el slider llama a
    // `reset()` en su `ngOnDestroy` y el servicio es `providedIn: 'root'`, así
    // que al reentrar arrastraban el tipo/lección de la sesión anterior.
    this.typeMedia.set(null);
    this.lessonSelected.set(null);
    this.isLessonFormVisible.set(false);
  }

  public get mediaControl () : FormControl<File | null> {
    return this.lessonForm.controls.media;
  }

  // Descarta el archivo elegido y no guardado. Se llama al cambiar de lección:
  // el servicio es root, así que si no, el archivo se colaría en la siguiente.
  public clearMediaSelection () : void {
    this.mediaControl.reset( null );
    this.mediaPreview.reset();
  }

  public setLessons = ( lessons : LessonPopulated[] ) => {
    this.lessons.set(lessons);
  }

  public setLessonSelected = ( lesson : LessonPopulated | null ) => {
    this.lessonSelected.set( lesson );
    if( lesson ){
     this.patchValuesForm( lesson );
     return;
    }
    this.clearMediaSelection();
    this.tempMedia.set( null );
  }

  public setIsLessonFormVisible = ( bol : boolean ) => {
    this.isLessonFormVisible.set( bol );
  }

  public setIsModulePopUpVisible = ( bol : boolean ) => {
    this.isModulePopUpVisible.set( bol );
  }

  public isLessonHidden = ( id : string ) : boolean => {
    return this.hiddenLessonIds().has( id );
  }

  public toggleLessonVisibility = ( id : string ) : void => {
    const next = new Set( this.hiddenLessonIds() );
    next.has( id ) ? next.delete( id ) : next.add( id );
    this.hiddenLessonIds.set( next );
  }

  public setTempMedia ( url : string | null ) : void {
    this.tempMedia.set( url );
  }

  public setMediaFile ( file : File | null ) : void {
    this.mediaFile.set( file );
  }

  // Acepta `null`: una lección recién creada no tiene archivo todavía, y la
  // señal ya era `LessonContentType | null`. Antes la firma era más estrecha
  // que la señal y el único llamador lo tapaba con un `as`.
  public setTypeMedia( type : LessonContentType | null ) : void {
    this.typeMedia.set( type );
  }
  
  public toggleVisibilityOfLessonForm = ( ) : void => {
    this.isLessonFormVisible.set( !this.isLessonFormVisible() );
    this.updateLesson( this.lessonSelected()! , this.lessonForm.value )
  }

  public toggleVisibilityOfModulePopUp = ( ) : void => {
    this.isModulePopUpVisible.set( !this.isModulePopUpVisible() );
  }

  public patchValuesForm = ( lesson : LessonPopulated  ) : void => {
    this.lessonForm.patchValue({
      title: lesson.title,
      description: lesson.description,
      id_module: lesson.id_module,
      lesson_number: lesson.lesson_number,
      media: null,
    });
    this.mediaPreview.reset();
    this.setTempMedia( lesson.file.url ?? null );
    this.setTypeMedia( lesson.file.resource_type );
  }

  public updateLesson = ( searched : LessonPopulated , value : Partial<{ title : string , description : string }> ) => {
      const lessonsCopy = this.lessons().map( lesson => lesson.id === searched.id ? { ...lesson , ...value } : {...lesson });
      this.setLessons( lessonsCopy )
  }

  public createEmptyLesson = ( ) => {
    const newLesson : LessonPopulated = {
      id_course: '',
      id_module: '',
      title: '',
      description: '',
      file: {
        id_file : null,
        url : null,
        resource_type : null,
        extension : null,
      },
      lesson_number: this.lessons().at(-1) ? +this.lessons().at(-1)!.lesson_number!+1 : 0,
      uploaded_at: new Date(),
    };
    this.setLessonSelected(newLesson);
    this.lessons.set([...this.lessons() , newLesson]);
    return newLesson;
  }

  public removeLesson = ( lessonToRemove : LessonPopulated ) : void => {
    const newLessonsArray = this.lessons().filter( lesson => 
      lesson.lesson_number !== lessonToRemove.lesson_number 
    );
    this.lessons.set( newLessonsArray );
  }

}
