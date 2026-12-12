import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

import { apiError } from '@utils/api-error';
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
                      apiError('No pudimos cargar las lecciones del curso.'),
                    );
  }

  public getLessonById = ( id_lesson : string ) : Observable<Lesson> => {
    return this.http.get<ApiResponse<LessonResponseDto>>(`${this.baseURL}/${id_lesson}`)
                    .pipe(
                      map( (lessonResponse) => {
                        return LessonMapper.mapResponseToLesson( lessonResponse.data );
                      }),
                      apiError('No pudimos cargar la lección.'),
                    );
  }

  public getLessonPopulatedById = ( id_lesson : string ) : Observable<LessonPopulated> => {
    return this.http
                    .get<ApiResponse<LessonPopulatedResponseDto>>(`${this.baseURL}/populated/${id_lesson}` )
                    .pipe(
                      map( (lessonResponse) => {
                        return LessonMapper.mapResponseToLessonPopulated( lessonResponse.data );
                      }),
                      apiError('No pudimos cargar la lección.'),
                    );
  }

  public saveLesson = ( lessonRequest : SaveLessonDto , file : File | null = null ) : Observable<Lesson> => {
    const { id , ...rest } = lessonRequest;
    const request$ = id
      ? this.http.put<ApiResponse<LessonResponseDto>>(`${this.baseURL}/update/${id}` , lessonRequest )
      : this.http.post<ApiResponse<LessonResponseDto>>(`${this.baseURL}/new` , rest );

    return request$.pipe(
      map( (lessonResponse) => LessonMapper.mapResponseToLesson( lessonResponse.data ) ),
      apiError('No pudimos guardar la lección.'),
    );
  }

  public deleteLesson = ( id_lesson : string ) : Observable<boolean> => {
    return this.http
            .delete<ApiResponse<boolean>>(`${this.baseURL}/delete/${id_lesson}` )
            .pipe(
              map( (response) =>{
                return response.data;
              }),
              apiError('No pudimos eliminar la lección.'),
            );
  }

}
