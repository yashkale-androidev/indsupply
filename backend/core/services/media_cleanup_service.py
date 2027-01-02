import logging

from functools import partial

from django.db import transaction
from django.db.models import F
from django.utils import timezone

from core.models import MediaCleanupTask

from core.services.cloudinary_service import (
    delete_image,
    ImageStorageError,
)


logger = logging.getLogger(__name__)


def process_cleanup_task(task_id):

    task = MediaCleanupTask.objects.filter(
        pk=task_id,
        processed_at__isnull=True,
    ).first()

    if task is None:
        return True

    now = timezone.now()

    try:

        delete_image(task.public_id)

    except ImageStorageError:

        MediaCleanupTask.objects.filter(
            pk=task_id,
            processed_at__isnull=True,
        ).update(
            attempts=F("attempts") + 1,
            last_attempt_at=now,
            last_error="Cloudinary deletion failed.",
        )

        logger.warning(
            "Media cleanup task %s remains pending.",
            task_id,
        )

        return False

    MediaCleanupTask.objects.filter(
        pk=task_id,
        processed_at__isnull=True,
    ).update(
        attempts=F("attempts") + 1,
        last_attempt_at=now,
        processed_at=timezone.now(),
        last_error="",
    )

    return True


def enqueue_image_cleanup(public_id):

    if not public_id:
        return None

    task, _ = MediaCleanupTask.objects.get_or_create(
        public_id=public_id,
    )

    if task.processed_at is None:

        transaction.on_commit(
            partial(process_cleanup_task, task.pk),
            robust=True,
        )

    return task