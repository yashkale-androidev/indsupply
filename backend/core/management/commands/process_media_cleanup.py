from django.core.management.base import BaseCommand, CommandError
from django.db.models import F

from core.models import MediaCleanupTask

from core.services.media_cleanup_service import (
    process_cleanup_task
)


class Command(BaseCommand):

    help = "Retry pending Cloudinary image deletions."

    def add_arguments(self, parser):

        parser.add_argument(
            "--limit",
            type=int,
            default=100,
        )

    def handle(self, *args, **options):

        limit = options["limit"]

        if not 1 <= limit <= 1000:
            raise CommandError("Limit must be between 1 and 1000.")

        tasks = list(
            MediaCleanupTask.objects.filter(
                processed_at__isnull=True
            ).order_by(
                F("last_attempt_at").asc(nulls_first=True),
                "created_at",
            ).values_list(
                "pk",
                flat=True,
            )[:limit]
        )

        success = 0
        failed = 0

        for task_id in tasks:

            if process_cleanup_task(task_id):
                success += 1
            else:
                failed += 1

        self.stdout.write(
            f"Processed: {len(tasks)}"
        )

        self.stdout.write(
            f"Successful: {success}"
        )

        self.stdout.write(
            f"Pending retry: {failed}"
        )