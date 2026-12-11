import type { ResourceValidTypes } from '@file/models/file.model';

export interface Lesson {
    id           ?: string;
    id_course     : string;
    id_module     : string;
    // Opcional porque el backend omite la clave si la lección no tiene archivo.
    id_file      ?: string;
    title         : string;
    description   : string;
    lesson_number : number;
    uploaded_at   : Date;
}

export interface LessonPopulated {
    id           ?: string;
    id_course     : string;
    id_module     : string;
    title         : string;
    description   : string;
    // `null` cuando la lección no tiene archivo. Un solo estado, en vez de los
    // cuatro campos en null que ese caso tendría si el objeto siempre estuviera.
    file          : {
        id_file : string | null;
        url     : string | null;
        resource_type : ResourceValidTypes | null;
        extension : string | null;
    } | null;
    lesson_number : number;
    uploaded_at   : Date;
}

export interface SaveLessonDto{
    id            ?: string;
    id_file       ?: string;
    lesson_number ?: number;
    id_module      : string;
    title          : string;
    description    : string;
}

export interface LessonDto{
    id            : string;
    id_course     : string;
    title         : string;
    description   : string;
    id_file      ?: string;
    unit         ?: number;
    chapter      ?: number;
    lesson_number ?: number;
    uploaded_at   ?: Date;
}