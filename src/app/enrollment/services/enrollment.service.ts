import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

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

  // Un 500 puede volver sin body JSON: sin el `?.` esto explota con
  // "Cannot read properties of undefined" y se pierde el error original.
  private handleError = ( fallbackMessage : string ) => {
    return ( { error } : any ) => throwError(
      () => new Error( error?.errorMessage ?? fallbackMessage )
    );
  }

  public getAllEnrollments = ( ) : Observable<Enrollment[]> => {
    return this.http
                    .get<ApiResponse<EnrollmentResponseDto[]>>( `${this.baseURL}/` )
                    .pipe(
                      map( ( enrollmentsResponse ) => {
                        return EnrollmentMapper.mapResponseToEnrollmentArray( enrollmentsResponse );
                      }),
                      catchError( this.handleError('No pudimos recopilar las inscripciones.') ),
                    );
  }

  public getEnrollmentPopulatedById = ( id_enrollment : string ) : Observable<EnrollmentDetailed> => {
    return this.http
                    .get<ApiResponse<EnrollmentPopulatedResponseDto>>( `${this.baseURL}/${id_enrollment}` )
                    .pipe(
                      map( ( enrollmentResponse ) => { 
                        return EnrollmentMapper.mapResponseToEnrollmentDetailed( enrollmentResponse.data );
                      }),
                      catchError( this.handleError('No pudimos recopilar la inscripción.') ),
                    );
  }

  public getResumeLessonForEnrollment = ( id_enrollment : string ) : Observable<ResumeLesson> => {
    return this.http
                    .get<ApiResponse<ResumeLessonResponseDto>>(`${this.baseURL}/${id_enrollment}/resume`)
                    .pipe(
                      map( ( resumeResponse ) => {
                        return EnrollmentMapper.mapResponseToResumeLesson( resumeResponse.data );
                      }),
                      catchError( this.handleError('No pudimos recuperar la lección a retomar.') ),
                    );
  }

  public getEnrollmentsByUserId = ( id_user : string ) : Observable<EnrollmentDetailed[]> => {
    return this.http
                    .get<ApiResponse<EnrollmentPopulatedResponseDto[]>>( `${this.baseURL}/user/${id_user}` )
                    .pipe(
                      map( ( enrollmentsResponse ) => {
                        return EnrollmentMapper.mapResponseToEnrollmentDetailedArray( enrollmentsResponse );
                      }),
                      catchError( this.handleError('No pudimos recopilar tus inscripciones.') ),
                    );
  }

  public getEnrollmentByUserIdAndCourseId = ( id_user : string , id_course : string ) : Observable<Enrollment> => {
    return this.http
                    .get<ApiResponse<EnrollmentResponseDto>>( `${this.baseURL}/user/${id_user}/course/${id_course}` )
                    .pipe(
                      map( ( enrollmentResponse ) => {
                        return EnrollmentMapper.mapResponseToEnrollment( enrollmentResponse.data );
                      }),
                      catchError( this.handleError('No pudimos recopilar la inscripción.') ),
                    );
  }

}
