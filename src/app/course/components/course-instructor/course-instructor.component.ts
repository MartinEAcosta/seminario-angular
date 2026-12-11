import { Component, computed, input } from '@angular/core';

import { CourseOwner } from '@course/models/course.model';

// Avatar + nombre del profesor de un curso. Dos variantes: "inline" (hero,
// avatar chico) y "card" (sección "Tu profesor", agrega bio). Sin
// `avatarUrl`, el avatar cae a iniciales — mismo patrón que el resto de la
// app no tiene todavía resuelto en ningún otro lado.
// Recibe el `owner` entero y deriva el resto: con `null` —profesor borrado—
// cae a "Profesor" con iniciales, así que ningún llamador arma el nombre ni
// decide el caso nulo por su cuenta.
@Component({
  selector: 'app-course-instructor',
  imports: [],
  templateUrl: './course-instructor.component.html',
  styleUrl: './course-instructor.component.scss'
})
export class CourseInstructorComponent {

  owner = input<CourseOwner | null>(null);
  bio = input<string | null>(null);
  variant = input<'inline' | 'card'>('inline');

  isCard = computed( () => this.variant() === 'card' );
  avatarUrl = computed( () => this.owner()?.avatar_url ?? null );
  hasAvatarUrl = computed( () => !!this.avatarUrl() );
  hasBio = computed( () => this.isCard() && !!this.bio()?.trim() );

  name = computed( () => {
    const owner = this.owner();
    return owner ? `${ owner.first_name } ${ owner.last_name }` : null;
  });
  displayName = computed( () => this.name()?.trim() || 'Profesor' );

  initials = computed( () => {
    const words = this.name()?.trim().split(/\s+/).filter(Boolean) ?? [];
    if ( words.length === 0 ) return '?';
    const first = words[0][0];
    const last = words.length > 1 ? words[words.length - 1][0] : '';
    return `${first}${last}`.toUpperCase();
  });
}
