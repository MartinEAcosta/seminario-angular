import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

import { LessonMapper } from '@mappers/lesson.mapper';
import { Lesson, LessonPopulated, SaveLessonDto } from '@lesson/models/lesson.model';
import { ApiResponse } from '@shared/models/api.response';
import { LessonPopulatedResponseDto, LessonResponseDto } from '@lesson/models/lesson.response';

@Injectable({
  providedIn: 'root'
})
export class LessonService {

  private http = inject(HttpClient);
  private baseURL : string = `${environment.apiURL}lessons`;
  
  constructor() { }

  public getAllLessonPopulatedFromCourse = ( id_course : string ) : Observable<LessonPopulated[]> => {
    return this.http
                    .get<ApiResponse<LessonPopulatedResponseDto[]>>(`${this.baseURL}/populated/course/${id_course}`)
                    .pipe(
                      map( (lessonResponse) => {
                        // console.log(lessonResponse)
                        return LessonMapper.mapResponseToLessonPopulatedArray( lessonResponse );
                      }),
                      catchError( ({ error }) => {
                        console.log(error)
                        return throwError(() => new Error(`${error.errorMessage}`));
                      }),
                    );
  }

  public getLessonById = ( id_lesson : string ) : Observable<Lesson> => {
    return this.http.get<ApiResponse<LessonResponseDto>>(`${this.baseURL}/${id_lesson}`)
                    .pipe(
                      map( (lessonResponse) => {
                        return LessonMapper.mapResponseToLesson( lessonResponse.data );
                      }),
                      catchError( ({ error }) => {
                        console.log(error)
                        return throwError(() => new Error(`${error.errorMessage}`));
                      })
                    );
  }

  public getLessonPopulatedById = ( id_lesson : string ) => {
    return this.http
                    .get<ApiResponse<LessonPopulatedResponseDto>>(`${this.baseURL}/populated/${id_lesson}` )
                    .pipe(
                      map( (lessonResponse) => {
                        return LessonMapper.mapResponseToLessonPopulated( lessonResponse.data );
                      }),
                      catchError( (error) => {
                        console.log(error);
                        return throwError(() => new Error(`${error.errorMessage}`));
                      }),
                    );
  }

  public getNextLesson = ( id_enrollment : string ) : Observable<LessonPopulated> => {
    return this.http
                    .get<ApiResponse<LessonPopulatedResponseDto>>(`${this.baseURL}/next/${id_enrollment}` )
                    .pipe(
                      map( ( lessonResponse ) => {
                          console.log(lessonResponse)
                          return LessonMapper.mapResponseToLessonPopulated( lessonResponse.data );
                      }),
                      catchError( (error) => {
                        console.log(error);
                        return throwError(() => new Error(`${error.errorMessage}`));
                      }),
                    );
  }

  // Solo guarda los datos. El medio se sube aparte, desde el componente, con
  // el id ya conocido (mismo flujo que el avatar y la portada del curso).
  public saveLesson = ( lessonRequest : SaveLessonDto ) : Observable<Lesson> => {
    const { id , ...rest } = lessonRequest;
    const request$ = id
      ? this.http.put<ApiResponse<LessonResponseDto>>(`${this.baseURL}/update/${id}` , lessonRequest )
      : this.http.post<ApiResponse<LessonResponseDto>>(`${this.baseURL}/new` , rest );

    return request$.pipe(
      map( (lessonResponse) => LessonMapper.mapResponseToLesson( lessonResponse.data ) ),
      catchError( ({ error }) => {
        console.error(error?.errorMessage);
        return throwError(() => new Error(`${error?.errorMessage}`));
      }),
    );
  }

  public deleteLesson = ( id_lesson : string ) : Observable<boolean> => {
    return this.http
            .delete<ApiResponse<boolean>>(`${this.baseURL}/delete/${id_lesson}` )
            .pipe(
              map( (response) =>{
                return response.data;
              }),
              catchError( ({ error }) => {
                console.log(error)
                return throwError(() => new Error(`${error.errorMessage}`));
              }),
            );
  }

}
