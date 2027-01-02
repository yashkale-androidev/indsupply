import uuid

from django.db import models
from django.conf import settings
from django.core.validators import RegexValidator

from .custom_models import *
import uuid
from django.utils import timezone


# =====================================================
# 1. USER PROFILE
# =====================================================

class UserProfile(models.Model):

    class AccountStatus(models.TextChoices):
        PENDING_VERIFICATION = "pending_verification", "Pending Verification"
        ACTIVE = "active", "Active"
        SUSPENDED = "suspended", "Suspended"
        DISABLED = "disabled", "Disabled"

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

    account_status = models.CharField(
        max_length=30,
        choices=AccountStatus.choices,
        default=AccountStatus.DISABLED
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        managed = True
        db_table = "user_profiles"

        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    account_status__in=[
                        "pending_verification",
                        "active",
                        "suspended",
                        "disabled"
                    ]
                ),
                name="profile_valid_account_status"
            )
        ]

    def __str__(self):
        return self.user.username


# =====================================================
# 2. USER CONSENT
# =====================================================

class UserConsent(models.Model):

    class ConsentType(models.TextChoices):
        TERMS = "terms", "Terms and Conditions"
        PRIVACY = "privacy", "Privacy Policy"

    id = models.BigAutoField(primary_key=True)

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="consents"
    )

    consent_type = models.CharField(
        max_length=20,
        choices=ConsentType.choices
    )

    version = models.CharField(max_length=30)

    accepted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = True
        db_table = "user_consents"

        constraints = [
            models.UniqueConstraint(
                fields=["user", "consent_type", "version"],
                name="unique_user_consent_version"
            )
        ]

    def __str__(self):
        return f"{self.user_id} - {self.consent_type} - {self.version}"


# =====================================================
# 3. OTP CHALLENGE
# =====================================================

class OTPChallenge(models.Model):

    class Purpose(models.TextChoices):
        REGISTRATION = "registration", "Registration"
        LOGIN = "login", "Login"
        PASSWORD_RESET = "password_reset", "Password Reset"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="otp_challenges"
    )

    mobile_number = models.CharField(max_length=16)

    purpose = models.CharField(
        max_length=30,
        choices=Purpose.choices
    )

    otp_hash = models.CharField(max_length=255)

    attempts = models.PositiveIntegerField(default=0)

    max_attempts = models.PositiveIntegerField(default=5)

    expires_at = models.DateTimeField()

    consumed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    invalidated_at = models.DateTimeField(
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = True
        db_table = "otp_challenges"

        indexes = [
            models.Index(
                fields=["mobile_number", "purpose", "-created_at"],
                name="otp_mobile_purpose_idx"
            ),
            models.Index(
                fields=["expires_at"],
                name="otp_expiry_idx"
            )
        ]

        constraints = [
            models.CheckConstraint(
                condition=models.Q(max_attempts__gt=0),
                name="otp_positive_max_attempts"
            ),
            models.CheckConstraint(
                condition=models.Q(
                    attempts__lte=models.F("max_attempts")
                ),
                name="otp_attempts_within_limit"
            ),
            models.CheckConstraint(
                condition=models.Q(
                    purpose__in=[
                        "registration",
                        "login",
                        "password_reset"
                    ]
                ),
                name="otp_valid_purpose"
            )
        ]

    def __str__(self):
        return f"{self.id} - {self.purpose}"

class EmailVerificationToken(models.Model):

    class Purpose(models.TextChoices):
      VERIFICATION = "verification", "Email Verification"
      EMAIL_CHANGE = "email_change", "Email Change"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="email_verification_tokens",
    )

    email = models.EmailField(max_length=254)

    purpose = models.CharField(
    max_length=20,
    choices=Purpose.choices,
    default=Purpose.VERIFICATION,
)

    previous_email = models.EmailField(
    max_length=254,
    blank=True,
    default="",
)

    token_hash = models.CharField(
        max_length=64,
        unique=True,
        editable=False,
    )

    expires_at = models.DateTimeField()

    consumed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    invalidated_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    class Meta:
        managed = True

        db_table = "email_verification_tokens"

        indexes = [
            models.Index(
                fields=["user", "-created_at"],
                name="email_verify_user_idx",
            ),
            models.Index(
                fields=["expires_at"],
                name="email_verify_expiry_idx",
            ),
        ]

        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    expires_at__gt=models.F("created_at")
                ),
                name="email_verify_valid_expiry",
            ),
            models.UniqueConstraint(
                fields=["user"],
                condition=models.Q(
                    consumed_at__isnull=True,
                    invalidated_at__isnull=True,
                ),
                name="email_verify_one_open_token",
            ),
            models.CheckConstraint(
    condition=models.Q(
        purpose__in=[
            "verification",
            "email_change",
        ]
    ),
    name="email_verify_valid_purpose",
),
        ]

    def __str__(self):
        return f"{self.id} - User {self.user_id}"

class PasswordResetToken(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="password_reset_tokens",
    )

    mobile_number = models.CharField(max_length=16)

    token_hash = models.CharField(
        max_length=64,
        unique=True,
        editable=False,
    )

    password_fingerprint = models.CharField(
        max_length=64,
        editable=False,
    )

    expires_at = models.DateTimeField()

    consumed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    invalidated_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    class Meta:

        managed = True

        db_table = "password_reset_tokens"

        indexes = [
            models.Index(
                fields=["user", "-created_at"],
                name="pwd_reset_user_idx",
            ),
            models.Index(
                fields=["expires_at"],
                name="pwd_reset_expiry_idx",
            ),
        ]

        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    expires_at__gt=models.F("created_at")
                ),
                name="pwd_reset_valid_expiry",
            ),
            models.UniqueConstraint(
                fields=["user"],
                condition=models.Q(
                    consumed_at__isnull=True,
                    invalidated_at__isnull=True,
                ),
                name="pwd_reset_one_open_token",
            ),
        ]

    def __str__(self):
        return f"{self.id} - User {self.user_id}"

class AuthSession(models.Model):

    class SessionType(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        STAFF = "staff", "Staff"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="auth_sessions",
    )

    session_type = models.CharField(
        max_length=20,
        choices=SessionType.choices,
    )

    refresh_jti = models.CharField(max_length=255)

    created_at = models.DateTimeField(auto_now_add=True)

    last_activity_at = models.DateTimeField(
        default=timezone.now
    )

    expires_at = models.DateTimeField()

    revoked_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        db_table = "auth_sessions"

        indexes = [
            models.Index(
                fields=["user", "revoked_at"],
                name="auth_session_user_idx",
            ),
            models.Index(
                fields=["expires_at"],
                name="auth_session_expiry_idx",
            ),
        ]

        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    session_type__in=["customer", "staff"]
                ),
                name="auth_session_valid_type",
            ),
        ]

    def __str__(self):
        return f"{self.user_id} - {self.session_type}"


class MediaCleanupTask(models.Model):

    id = models.BigAutoField(primary_key=True)

    public_id = models.CharField(
        max_length=255,
        unique=True,
    )

    attempts = models.PositiveIntegerField(default=0)

    last_error = models.CharField(
        max_length=255,
        blank=True,
        default="",
    )

    last_attempt_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    processed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "media_cleanup_tasks"

        indexes = [
            models.Index(
                fields=["processed_at", "created_at"],
                name="media_cleanup_pending_idx",
            ),
        ]

    def __str__(self):
        return self.public_id