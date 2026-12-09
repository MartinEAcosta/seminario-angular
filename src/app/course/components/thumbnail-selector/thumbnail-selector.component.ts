import { Component, inject } from '@angular/core';

import { CourseFormState, MAX_THUMBNAIL_BYTES } from '@course/state/course-form/course-form-state';
import { imageFileRules, selectFileIntoControl } from '@file/utils/file-control-change';
import { ToastService } from '@shared/services/toast/toast.service';

// Portada del curso: el <input type="file"> guarda el File en
// `courseForm.thumbnail` y `course-step-data` lo sube al guardar.
@Component({
  selector: 'app-thumbnail-selector',
  imports: [],
  templateUrl: './thumbnail-selector.component.html',
  styleUrl: './thumbnail-selector.component.scss'
})
export class ThumbnailSelectorComponent {

  private toastService = inject(ToastService);
  courseFormState = inject(CourseFormState);

  onThumbnailSelected( event : Event ) : void {
    const result = selectFileIntoControl( event , this.courseFormState.thumbnailControl , this.courseFormState.thumbnailPreview , imageFileRules( MAX_THUMBNAIL_BYTES ) );

    if( result.status === 'rejected' ) this.toastService.showWarning( result.message );
  }

}
