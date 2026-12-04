export type LessonContentType = 'video' | 'document' | 'image';

export interface Lesson {
    id           ?: string;
    id_course     : string;
    id_module     : string;
    id_file       : string;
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
    file          : {
        id_file : string | null;
        url     : string | null;
        resource_type : LessonContentType | null;
        extension : string | null;
    };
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