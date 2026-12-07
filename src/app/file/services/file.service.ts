import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, forkJoin, map, Observable, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

import { FileMapper } from '@mappers/file.mapper';
import { ApiResponse } from '@shared/models/api.response';
import { FileResponseDto } from '@file/models/file.response';
import { UploadedFile, UploadFolder } from '@file/models/file.model';

@Injectable({
  providedIn: 'root'
})
export class FileService {

  private http = inject(HttpClient);
  private baseURL : string = `${environment.apiURL}file`;

  constructor ( ) { }

  uploadFiles = ( folder : UploadFolder , id_entity : string , files : FileList  ) : Observable<UploadedFile[]> => {
    if( !files ) return of([]);

    const uploadObservable = Array.from( files ).map( ( uniqueFile ) => 
      this.uploadFile( folder, id_entity , uniqueFile  )
    );
    // Se encarga de esperar hasta todas las peticiones emitan un valor, en caso de fallar
    // vuelve hacia atras
    return forkJoin(uploadObservable);
  }
  
  uploadFile = ( folder : UploadFolder , id_entity : string, file : File ) : Observable<UploadedFile> => {
    const formData = new FormData( );
    formData.append( 'files', file );
    return this.http
                .post<ApiResponse<FileResponseDto>>(
                                    `${this.baseURL}/upload/single/${folder}/${id_entity}`, 
                                    formData,
                                  )
                                  .pipe(
                                    map( fileResponse => {
                                      console.log(fileResponse)
                                      return FileMapper.mapResponseToFile( fileResponse.data );
                                    }),
                                    catchError( ( error ) => throwError( () => error ) ),
                                  );
  }

  deleteFile = ( id : string ) : Observable<ApiResponse<boolean>> => {
    console.log(id)
    return this.http
                .delete<ApiResponse<boolean>>(
                                      `${this.baseURL}/${id}`,
                                    )
                                    .pipe(
                                      map( fileResponse => {
                                        console.log(fileResponse);
                                        return fileResponse;
                                      }),
                                      catchError( ( error ) => throwError( () => error ) ),
                                    );
  }
  
  deleteCourseThumbnail = ( id : string ) : Observable<ApiResponse<boolean>> => {
    return this.http
                .delete<ApiResponse<boolean>>(
                                      `${this.baseURL}/course-thumbnail/${id}`,
                                    )
                                    .pipe(
                                      map( fileResponse => {
                                        console.log(fileResponse);
                                        return fileResponse;
                                      }),
                                      catchError( ( error ) => throwError( () => error ) ),
                                    );
  }

  getFileByPublicId = ( public_id : string ) => {
    return this.http
                .get<ApiResponse<FileResponseDto>>(
                                    `${this.baseURL}/get/${public_id}`
                                  )
                                  .pipe(
                                    map( res => {
                                      console.log(res);
                                      return res;
                                    }),
                                    catchError( ( error ) => throwError( () => error ) ),
                                  )
  }

}
