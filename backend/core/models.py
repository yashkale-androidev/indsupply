from django.db import models
from .custom_models import *
# Create your models here.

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