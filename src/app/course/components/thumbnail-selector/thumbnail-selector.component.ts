import { Component, inject, input } from '@angular/core';

import { CourseFormState, MAX_THUMBNAIL_BYTES } from '@course/state/course-form/course-form-state';
import { selectFileIntoControl } from '@file/utils/file-control-change';
import { INVALID_IMAGE_TYPE_MESSAGE, isAllowedImageType } from '@file/utils/allowed-media-type';
import { ToastService } from '@shared/services/toast/toast.service';

// Portada del curso. Con `editable` muestra el <input type="file"> que guarda el
// File en `courseForm.thumbnail`; sin él solo muestra la portada actual (como en
// el paso de contenido, donde no hay nada que la guarde).
@Component({
  selector: 'app-thumbnail-selector',
  imports: [],
  templateUrl: './thumbnail-selector.component.html',
  styleUrl: './thumbnail-selector.component.scss'
})
export class ThumbnailSelectorComponent {

  private toastService = inject(ToastService);
  courseFormState = inject(CourseFormState);

  editable = input<boolean>(false);

  onThumbnailSelected( event : Event ) : void {
    const result = selectFileIntoControl( event , this.courseFormState.thumbnailControl , this.courseFormState.thumbnailPreview , {
      maxBytes           : MAX_THUMBNAIL_BYTES,
      maxSizeMessage     : 'La portada supera los 5 MB. Elegí una imagen más liviana.',
      isAllowedType      : isAllowedImageType,
      invalidTypeMessage : INVALID_IMAGE_TYPE_MESSAGE,
    });

    if( result.status === 'rejected' ) this.toastService.showWarning( result.message );
  }

}
