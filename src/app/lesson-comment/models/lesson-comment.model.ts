import { UserRole } from '@auth/models/auth.model';

export interface LessonCommentAuthor {
    id         : string;
    first_name : string;
    last_name  : string;
    avatar_url : string | null;
    role       : UserRole;
}

// Un comentario borrado sigue llegando SÓLO cuando es una pregunta con
// respuestas: el hilo tiene que seguir en pie o las respuestas quedarían
// huérfanas. En ese caso `isDeleted` es true y `content`/`author` son null,
// así que la UI nunca puede asumir que esos dos campos están.
export interface LessonComment {
    id            : string;
    id_lesson     : string;
    id_course     : string;
    // `null` = es una pregunta de primer nivel. Con valor = es una respuesta.
    id_parent     : string | null;
    isDeleted     : boolean;
    content       : string | null;
    author        : LessonCommentAuthor | null;
    // Lo resuelve el backend contra el dueño del curso: es lo que pinta el
    // badge "Profesor". No se deriva en el cliente comparando ids.
    isCourseOwner : boolean;
    repliesCount  : number;
    hasOwnerReply : boolean;
    createdAt     : Date;
    editedAt      : Date | null;
}

// El único campo que sale del formulario es `content`. El resto lo resuelve el
// backend con el token y los params de la ruta, por eso no viaja en el body.
export interface SaveLessonCommentDto {
    content : string;
}
