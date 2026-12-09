// Formas crudas que llegan del backend para lesson-comment. Nada de este
// archivo se usa en un componente: todo pasa antes por `LessonCommentMapper`.
//
// Las fechas se tipan `string`: `JSON.parse` no construye `Date`. El backend
// las declara `Date` en su propio DTO, pero lo que cruza el cable es ISO.

import { UserRole } from '@auth/models/auth.model';

export interface CommentAuthorResponseDto {
  id         : string;
  first_name : string;
  last_name  : string;
  avatar_url : string | null;
  role       : UserRole;
}

export interface LessonCommentResponseDto {
  id              : string;
  id_lesson       : string;
  id_course       : string;
  id_parent       : string | null;
  is_deleted      : boolean;
  content         : string | null;
  author          : CommentAuthorResponseDto | null;
  is_course_owner : boolean;
  replies_count   : number;
  has_owner_reply : boolean;
  created_at      : string;
  edited_at       : string | null;
}
