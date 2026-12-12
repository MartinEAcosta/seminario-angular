import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

import { apiError } from '@utils/api-error';
import { ApiResponse } from '@shared/models/api.response';
import { EnrollmentPopulatedResponseDto, EnrollmentResponseDto, ResumeLessonResponseDto } from '@enrollment/models/enrollment.response';
import { Enrollment, EnrollmentDetailed, ResumeLesson } from '@enrollment/models/enrollment.model';
import { EnrollmentMapper } from '@mappers/enrollment.mapper';

@Injectable({
  providedIn: 'root'
})
export class EnrollmentService {

  private http = inject(HttpClient);
  private baseURL : string = `${environment.apiURL}enrollments`;

  constructor() { }

  public getAllEnrollments = ( ) : Observable<Enrollment[]> => {
    return this.http
                    .get<ApiResponse<EnrollmentResponseDto[]>>( `${this.baseURL}/` )
                    .pipe(
                      map( ( enrollmentsResponse ) => {
                        return EnrollmentMapper.mapResponseToEnrollmentArray( enrollmentsResponse );
                      }),
                      apiError('No pudimos recopilar las inscripciones.'),
                    );
  }

  public getEnrollmentPopulatedById = ( id_enrollment : string ) : Observable<EnrollmentDetailed> => {
    return this.http
                    .get<ApiResponse<EnrollmentPopulatedResponseDto>>( `${this.baseURL}/${id_enrollment}` )
                    .pipe(
                      map( ( enrollmentResponse ) => { 
                        return EnrollmentMapper.mapResponseToEnrollmentDetailed( enrollmentResponse.data );
                      }),
                      apiError('No pudimos recopilar la inscripción.'),
                    );
  }

  public getResumeLessonForEnrollment = ( id_enrollment : string ) : Observable<ResumeLesson> => {
    return this.http
                    .get<ApiResponse<ResumeLessonResponseDto>>(`${this.baseURL}/${id_enrollment}/resume`)
                    .pipe(
                      map( ( resumeResponse ) => {
                        return EnrollmentMapper.mapResponseToResumeLesson( resumeResponse.data );
                      }),
                      apiError('No pudimos recuperar la lección a retomar.'),
                    );
  }

  public getEnrollmentsByUserId = ( id_user : string ) : Observable<EnrollmentDetailed[]> => {
    return this.http
                    .get<ApiResponse<EnrollmentPopulatedResponseDto[]>>( `${this.baseURL}/user/${id_user}` )
                    .pipe(
                      map( ( enrollmentsResponse ) => {
                        return EnrollmentMapper.mapResponseToEnrollmentDetailedArray( enrollmentsResponse );
                      }),
                      apiError('No pudimos recopilar tus inscripciones.'),
                    );
  }

  public getEnrollmentByUserIdAndCourseId = ( id_user : string , id_course : string ) : Observable<Enrollment> => {
    return this.http
                    .get<ApiResponse<EnrollmentResponseDto>>( `${this.baseURL}/user/${id_user}/course/${id_course}` )
                    .pipe(
                      map( ( enrollmentResponse ) => {
                        return EnrollmentMapper.mapResponseToEnrollment( enrollmentResponse.data );
                      }),
                      apiError('No pudimos recopilar la inscripción.'),
                    );
  }

  public markLessonAsCompleted = ( id_enrollment : string , id_lesson : string ) : Observable<Enrollment> => {
    return this.http
                  .put<ApiResponse<EnrollmentResponseDto>>( `${this.baseURL}/completed-lessons` , { id_enrollment , id_lesson } )
                  .pipe(
                    map( ( enrollmentResponse ) => {
                      return EnrollmentMapper.mapResponseToEnrollment( enrollmentResponse.data );
                    }),
                    apiError('No pudimos marcar la lección como completada.'),
                  );
  }

  public unmarkLessonAsCompleted = ( id_enrollment : string , id_lesson : string ) : Observable<Enrollment> => {
    return this.http
                  .delete<ApiResponse<EnrollmentResponseDto>>( `${this.baseURL}/completed-lessons` , { body: { id_enrollment , id_lesson } } )
                  .pipe(
                    map( ( enrollmentResponse ) => {
                      return EnrollmentMapper.mapResponseToEnrollment( enrollmentResponse.data );
                    }),
                    apiError('No pudimos marcar la lección como no completada.'),
                  );
    }
}
