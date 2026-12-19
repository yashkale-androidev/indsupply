from django.db import models
from django.conf import settings
from django.core.validators import RegexValidator

from .custom_models import *


class UserProfile(models.Model):

    id = models.BigAutoField(primary_key=True)

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile"
    )

    mobile_number = models.CharField(
        max_length=16,
        unique=True,
        null=True,
        blank=True,
        validators=[
            RegexValidator(
                regex=r"^\+[1-9][0-9]{1,14}$",
                message="Enter a valid international mobile number."
            )
        ]
    )

    is_mobile_verified = models.BooleanField(default=False)

    is_email_verified = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        managed = True
        db_table = "user_profiles"

    def __str__(self):
        return self.user.username

class UserConsent(models.Model):

    class ConsentType(models.TextChoices):
        TERMS = "terms", "Terms and Conditions"
        PRIVACY = "privacy", "Privacy Policy"

    id = models.BigAutoField(primary_key=True)

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="consents",
    )

    consent_type = models.CharField(
        max_length=20,
        choices=ConsentType.choices,
    )

    version = models.CharField(max_length=30)

    accepted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = True
        db_table = "user_consents"

        constraints = [
            models.UniqueConstraint(
                fields=["user", "consent_type", "version"],
                name="unique_user_consent_version",
            )
        ]

    def __str__(self):
        return f"{self.user_id} - {self.consent_type} - {self.version}"