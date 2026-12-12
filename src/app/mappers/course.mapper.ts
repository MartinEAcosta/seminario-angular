// Practica vista en el curso de Fernando Herrera, similar a patrón DTO ( Data Transfer Object ),
// utilizado previamente en Java.
import type { Course, CourseCurriculum, CourseDTO, CoursePopulated } from '@course/models/course.model';
import { ApiResponse } from '@shared/models/api.response';
import type { CourseCurriculumResponseDto, CoursePopulatedResponseDto, CourseResponseDto } from '@course/models/course.response';
import { FormGroup } from '@angular/forms';

export class CourseMapper {

    static mapToCourseDto ( form : FormGroup , limitedCapacity ?: boolean ) : CourseDTO {
      const formValues = form.getRawValue();
      return {
        title         : formValues.title,
        description   : formValues.description,
        id_category   : formValues.id_category,
        price         : formValues.price ? formValues.price : 0,
        capacity      : limitedCapacity ? formValues.capacity : null,
      }
    }
    
    // Vista plana del curso, sin el profesor. `GET /courses` y `GET /courses/:id`
    // sí lo devuelven (los dos pasan por `findCourseWithOwnerById` / `findAllCourses`
    // allá), así que acá el owner no se pierde: se descarta a propósito. Para la
    // pantalla que lo necesita está `mapResponseToCoursePopulated`.
    static mapResponseToCourse ( response : CourseResponseDto ) : Course {
        return {
            id: response.id ,
            title: response.title,
            description: response.description,
            id_category: response.id_category,
            category_name: response.category_name,
            thumbnail_url: response.thumbnail_url ?? null,
            id_file: response.id_file ?? null,
            id_owner: response.id_owner,
            price: response.price ?? 0, // Si no existe, se asigna 0 por defecto
            current_enrolled: response.current_enrolled,
            // `capacity` llega con la clave ausente, nunca `null`: este `??` es lo
            // único que traduce clave-ausente al `null` del modelo interno.
            capacity: response.capacity ?? null,
            spots_remaining: response.spots_remaining,
        };
    }

    static mapResponseToCoursePopulated ( response : CoursePopulatedResponseDto ) : CoursePopulated {
        return {
            id: response.id,
            title: response.title,
            description: response.description,
            id_category: response.id_category,
            category_name: response.category_name,
            thumbnail_url: response.thumbnail_url ?? "",
            id_file: response.id_file ?? "",
            // Del campo persistido del curso, no de `owner.id`: los dos valen lo mismo
            // mientras el profesor exista, pero sólo este sobrevive a que lo borren.
            id_owner: response.id_owner,
            owner: response.owner,
            price: response.price ?? 0,
            current_enrolled: response.current_enrolled,
            capacity: response.capacity ?? null,
            spots_remaining: response.spots_remaining,
        };
    }

    static mapResponseToCourseArray ( response : ApiResponse<CourseResponseDto[]> ) : Course[] {
        return response.data.map( this.mapResponseToCourse );
    }

    // Contrato idéntico al modelo interno, a propósito: el backend arma este DTO
    // para esta pantalla campo por campo,
    // sin claves ausentes ni conversiones, y su único `??` ya coincide con el
    // `resume_lesson_id : string | null` del modelo. `modules` además llega tipado
    // `CurriculumModule`, porque `course.response.ts` lo importa del modelo.
    // Copiar campo por campo sería un clon escrito a mano que el compilador no
    // puede equivocar; el DTO se mantiene declarado para que un cambio del backend
    // rompa en un solo archivo, y este método queda como el lugar donde entraría
    // la primera normalización real si alguna vez divergen.
    static mapResponseToCurriculum ( response : CourseCurriculumResponseDto ) : CourseCurriculum {
        return response;
    }

}
