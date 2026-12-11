import { FormGroup } from "@angular/forms";
import { ApiResponse } from "@shared/models/api.response";
import { LessonPopulatedResponseDto, LessonResponseDto } from "@lesson/models/lesson.response";
import { Lesson, LessonPopulated, SaveLessonDto } from "@lesson/models/lesson.model";

export class LessonMapper {

    static mapToCreateLessonDto = ( form : FormGroup ) : SaveLessonDto => {
        return {
            title : form.get('title')?.value.trim(),
            id_module : form.get('id_module')?.value,
            description : form.get('description')?.value.trim(),
            lesson_number : form.get('lesson_number')?.value,
        };
    };

    static mapResponseToLesson = ( response : LessonResponseDto ) : Lesson => {
        return {
            id        : response.id,
            id_course : response.id_course,
            id_module : response.id_module,
            title : response.title,
            description : response.description,
            id_file : response.id_file,
            lesson_number :  response.lesson_number,
            uploaded_at : new Date(response.uploaded_at),
        };
    }

    static mapResponseToLessonArray( response : ApiResponse<LessonResponseDto[]> ) : Lesson[] {
        return response.data.map( this.mapResponseToLesson );
    }

    static mapResponseToLessonPopulated = ( response : LessonPopulatedResponseDto ) : LessonPopulated => {
        return {
            id : response.id,
            id_course : response.id_course,
            id_module : response.id_module,
            title : response.title,
            description : response.description,
            // `id` y `resource_type` se copian directo: el backend garantiza la
            // clave en los dos. `url` y `extension` conservan su `?? null`, que es
            // lo único que traduce clave-ausente a "no hay dato".
            file : response.file
                ? {
                    id_file : response.file.id,
                    url     : response.file.url ?? null,
                    resource_type : response.file.resource_type,
                    extension : response.file.extension ?? null,
                }
                : null,
            lesson_number :  response.lesson_number,
            uploaded_at : new Date(response.uploaded_at),
        }
    }

    static mapResponseToLessonPopulatedArray( response : ApiResponse<LessonPopulatedResponseDto[]> ) : LessonPopulated[] {
        return response.data.map( this.mapResponseToLessonPopulated );
    }
}