from django.conf import settings
from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import UserProfile


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def create_user_profile(sender, instance, created, raw=False, **kwargs):

    if raw:
        return

    if created:

        account_status = (
            UserProfile.AccountStatus.ACTIVE
            if instance.is_active
            else UserProfile.AccountStatus.DISABLED
        )

        UserProfile.objects.get_or_create(
            user=instance,
            defaults={
                "account_status": account_status
            }
        )