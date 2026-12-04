import { inject, Injectable, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { LessonContentType, LessonPopulated } from '../../models/lesson.model';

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
  });

  public lessons = signal<LessonPopulated[]>([]);
  public lessonSelected = signal<LessonPopulated | null>( null );

  public mediaFile = signal<File | null>(null);
  public tempMedia = signal<string | null>(null);
  public typeMedia = signal<LessonContentType | null>(null);
  public isLessonFormVisible = signal<boolean>( false );
  public isModulePopUpVisible = signal<boolean>( false );
  public hiddenLessonIds = signal<Set<string>>(new Set());

  public reset () : void  {
    this.lessons.set([]);
    this.lessonForm.reset();
    this.mediaFile.set(null);
    this.tempMedia.set(null);
    // `typeMedia` y `lessonSelected` también se limpian: el slider llama a
    // `reset()` en su `ngOnDestroy` y el servicio es `providedIn: 'root'`, así
    // que al reentrar arrastraban el tipo/lección de la sesión anterior.
    this.typeMedia.set(null);
    this.lessonSelected.set(null);
    this.isLessonFormVisible.set(false);
  }

  public setLessons = ( lessons : LessonPopulated[] ) => {
    this.lessons.set(lessons);
  }

  public setLessonSelected = ( lesson : LessonPopulated | null ) => {
    this.lessonSelected.set( lesson );
    if( lesson ){
     this.patchValuesForm( lesson );
    }
    console.log(this.lessonSelected())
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
    });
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
    this.setTempMedia(null);
    this.setMediaFile(null);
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
