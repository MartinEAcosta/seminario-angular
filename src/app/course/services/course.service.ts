import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';

import { environment } from '../../../environments/environment';
import { apiError } from '@utils/api-error';
import { Course, CourseCurriculum, CourseDTO, CoursePopulated } from '@course/models/course.model';
import { CourseMapper } from '@mappers/course.mapper';
import { ApiResponse, PaginationResponse, PaginationResponseDto } from '@shared/models/api.response';
import { CourseCurriculumResponseDto, CoursePopulatedResponseDto, CourseResponseDto } from '@course/models/course.response';
import { PaginationMapper } from '@mappers/pagination.mapper';
import { CourseSearchQuery } from '@shared/search/models/course-search.model';
import { CourseQueryMapper } from '@mappers/course-query.mapper';


@Injectable({
  providedIn: 'root',
})
export class CourseService {

  private http = inject(HttpClient);
  private baseURL: string = `${environment.apiURL}courses`;

  public getAll = ( options ?: CourseSearchQuery ): Observable<PaginationResponseDto<CoursePopulated>> => {
    console.log(options)
    const params = options ? CourseQueryMapper.toRequestParams( options ) : {};
    console.log(params);
    return this.http.get<PaginationResponse<CoursePopulatedResponseDto>>(`${this.baseURL}`, {
      params,
    })
    .pipe(
      map((courseResponse) => {
        console.log(courseResponse)
        return PaginationMapper.mapToPaginationDto( courseResponse, CourseMapper.mapResponseToCoursePopulated );
      }),
      catchError((error) => {
        console.log(error);
        return of({
          items: [],
          pages: 0,
          current_page: 1,
          limit: 0,
          total: 0,
          next: null,
          prev: null,
        });
      })
    );
  };

  public getById = (id: string): Observable<Course> => {
    return this.http.get<ApiResponse<CourseResponseDto>>(`${this.baseURL}/${id}`)
                      .pipe(
                        map((courseResponse) => {

                          return CourseMapper.mapResponseToCourse(courseResponse.data);
                        }
                        ),
                        apiError('No pudimos cargar el curso.'),
                      );
  }

  public getCoursePopulatedById = ( id : string ) : Observable<CoursePopulated> => {
    return this.http.get<ApiResponse<CoursePopulatedResponseDto>>(`${this.baseURL}/${id}`)
                      .pipe(
                        map((courseResponsePopulated) => {
                          return CourseMapper.mapResponseToCoursePopulated( courseResponsePopulated.data );
                        }),
                        apiError('No pudimos cargar el curso.'),
                      )
  }

  // Solo guarda los datos. La portada se sube aparte, desde el componente,
  // después de tener el id (mismo flujo que el avatar del perfil): así un fallo
  // de la subida no hace que un curso ya creado parezca no guardado.
  public saveCourse = ( courseRequest: CourseDTO ): Observable<Course> => {
    const { id, ...rest } = courseRequest;
    const request$ = id
      ? this.http.put<ApiResponse<CourseResponseDto>>(`${this.baseURL}/update/${id}`, rest)
      : this.http.post<ApiResponse<CourseResponseDto>>(`${this.baseURL}/new`, rest);

    return request$.pipe(
      map((courseResponse) => CourseMapper.mapResponseToCourse(courseResponse.data)),
      apiError('No pudimos guardar el curso.'),
    );
  };

  public deleteCourse = (id: string): Observable<boolean> => {
    return this.http
      .delete<ApiResponse<{removed : boolean}>>(`${this.baseURL}/delete/${id}`)
      .pipe(
        map((courseResponse) => {
          return courseResponse.data.removed;
        }),
        // Recupera en vez de relanzar, así que no usa `apiError`: el llamador
        // distingue el fallo por el `false`, no por un error en el stream.
        catchError(( err ) => {
          console.error( err );
          return of(false);
        })
      );
  };

  public getCurriculumByCourseId = ( id_course : string ) : Observable<CourseCurriculum> => {
    return this.http
                    .get<ApiResponse<CourseCurriculumResponseDto>>( `${this.baseURL}/${id_course}/curriculum` )
                    .pipe(
                      map( ( courseResponse ) => {
                        return CourseMapper.mapResponseToCurriculum( courseResponse.data );
                      }),
                      apiError('No pudimos cargar el contenido del curso.'),
                    );
  }
}
