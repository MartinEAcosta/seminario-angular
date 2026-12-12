import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ModuleMapper } from '@mappers/module.mapper';
import { map, Observable } from 'rxjs';

import { apiError } from '@utils/api-error';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '@shared/models/api.response';
import { ModulePopulatedResponseDto, ModuleResponseDto } from '@module/models/module.response';
import { Module, ModuleDTO, ModulePopulated } from '../models/module.model';

@Injectable({
  providedIn: 'root'
})
export class ModuleService {

  private http = inject(HttpClient);
  private baseURL : string = `${environment.apiURL}modules`;

  constructor() { }

  public saveModule = ( moduleRequest : ModuleDTO ) : Observable<Module> => {
    const { id , ...rest } = moduleRequest;

    if( id ){
      return this.http
                    .put<ApiResponse<ModuleResponseDto>>(`${this.baseURL}/update/${id}` , moduleRequest )
                    .pipe(
                    map(( modulesResponse ) => {
                      return ModuleMapper.mapResponseToModule(modulesResponse.data);
                    }),
                    apiError('No pudimos guardar el módulo.'),
                  );
    }
    else{
      return this.http
                    .post<ApiResponse<ModuleResponseDto>>(`${this.baseURL}/new` , rest )
                    .pipe(
                    map(( modulesResponse ) => {
                      return ModuleMapper.mapResponseToModule(modulesResponse.data);
                    }),
                    apiError('No pudimos guardar el módulo.'),
                  );
    }
  }

  public getModulesByCourseId = ( id_course : string ) : Observable<ModulePopulated[]> => {
    return this.http
                .get<ApiResponse<ModulePopulatedResponseDto[]>>(`${this.baseURL}/course/detailed/${id_course}`)
                .pipe(
                  map(( modulesResponse ) => {
                    return ModuleMapper.mapResponseToModulePopulatedArray(modulesResponse);
                  }),
                  apiError('No pudimos cargar los módulos del curso.'),
                );
  }

}
