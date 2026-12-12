export interface Course {
    id              : string;
    title           : string;
    description     : string;
    id_category     : string;
    category_name   : string;
    thumbnail_url   : string | null;
    id_file         : string | null;
    id_owner        : string;
    price           : number;
    current_enrolled: number;
    capacity?       : number | null;
    spots_remaining?: number | null;
};

export interface CourseOwner {
    id : string;
    first_name : string;
    last_name : string;
    avatar_url : string | null;
};

// `owner` es `null` cuando el profesor fue borrado: el backend devuelve el curso
// igual en vez de hacerlo desaparecer del resultado, así que el caso es parte de su
// diseño y no un borde teórico. `id_owner` (heredado de `Course`) sobrevive a ese
// caso porque es el campo persistido en el curso; `owner.id` es el eco del join.
export interface CoursePopulated extends Course {
    owner           : CourseOwner | null;
};

export interface CourseDTO {
    id?           : string;
    title         : string;
    description   : string;
    id_category   : string;
    thumbnail_url ?: string;
    id_file       ?: string;
    id_owner     ?: string;
    price?        : number;
    capacity?     : number | null;
}

export interface CurriculumLesson {
    id    : string;
    title : string;
    lesson_number : number;
    is_completed  : boolean;
    position : number;
}

export interface CurriculumModule {
    id    : string;
    title : string;
    unit  : number;
    lessons : CurriculumLesson[];
}

export interface CourseCurriculum {
    id_course       : string;
    total_lessons   : number;
    completed_count : number;
    progress        : number;
    is_course_completed : boolean;
    resume_lesson_id : string | null;
    modules : CurriculumModule[];
}

