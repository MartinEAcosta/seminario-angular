export type AuthStatus = 'checking' | 'authenticated' | 'not-authenticated';
export type UserRole = 'student' | 'teacher' | 'admin';

export interface AuthResponse {
    ok:      boolean;
    user:    User;
    token:   string;
}


export interface User {
    id              : string;
    first_name      : string;
    last_name       : string;
    email           : string;
    isEmailVerified : boolean;
    role            : UserRole;
    // Derivado, nunca persistido: el backend lo hidrata del `File.url` poblado y
    // lo normaliza a `null` cuando no hay (`user.entity.ts:41`). La clave viaja
    // siempre; el valor puede ser null.
    avatar_url      : string | null;
    // Opcional **y** nullable, porque faltan de dos maneras distintas: una cuenta
    // recién creada no tiene archivo —el registro no tiene paso de avatar, así que
    // no hay nada que referenciar— y `POST /auth/register` omite la clave
    // (`register-user.ts:47-57`); el resto de los endpoints spreadean la entidad,
    // que lo normaliza a `null` (`user.entity.ts:38`). Recién trae un valor cuando
    // el usuario sube una foto desde su perfil.
    id_file        ?: string | null;
}

export interface UserDTO {
    first_name     ?: string;
    last_name      ?: string;
    email           : string;
    password       ?: string | null;
    id_file        ?: string | null;
}

export interface PasswordDTO {
    currentPassword : string;
    newPassword : string;
}

