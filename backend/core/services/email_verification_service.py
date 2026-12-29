import secrets
import hashlib
import re

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from django.core.validators import validate_email
from django.core.exceptions import ValidationError

from core.models import EmailVerificationToken, UserProfile

from core.services.email_service import (
    send_verification_email,
    EmailDeliveryError,
)
from django.db import IntegrityError
from django.db.models.functions import Lower, Trim


User = get_user_model()

EMAIL_TOKEN_EXPIRY_MINUTES = 15
EMAIL_RESEND_SECONDS = 60
EMAIL_MAX_REQUESTS_PER_HOUR = 5


# ==================================================
# CUSTOM EXCEPTIONS
# ==================================================

class EmailVerificationError(Exception):
    pass


class EmailCooldownError(Exception):
    pass


class EmailRateLimitError(Exception):
    pass


# ==================================================
# TOKEN GENERATION AND HASHING
# ==================================================

def generate_email_token():
    """Generate a secure 256-bit random token."""

    return secrets.token_urlsafe(32)


def hash_email_token(token):
    """Store only the SHA-256 hash of the token."""

    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()


# ==================================================
# ACCOUNT ELIGIBILITY
# ==================================================

def is_email_verification_eligible(user, profile):

    return (
        user.is_active
        and not user.is_staff
        and not user.is_superuser
        and profile.is_mobile_verified
        and profile.account_status
        == UserProfile.AccountStatus.ACTIVE
        and user.groups.filter(name="CUSTOMER").exists()
    )


# ==================================================
# CREATE VERIFICATION TOKEN
# ==================================================

@transaction.atomic
def create_email_verification_token(
    user_id,
    new_email=None,
    current_password=None,
    expected_password_hash=None,
):

    user = User.objects.select_for_update().filter(
        pk=user_id
    ).first()

    if user is None:
        raise EmailVerificationError(
            "Invalid customer account."
        )

    profile = UserProfile.objects.select_for_update().filter(
        user=user
    ).first()

    if profile is None:
        raise EmailVerificationError(
            "Customer profile not found."
        )

    if not is_email_verification_eligible(user, profile):
        raise EmailVerificationError(
            "Account is not eligible for email verification."
        )

    current_email = (user.email or "").strip().lower()

    # Determine verification purpose
    if new_email is not None:

        if (
            not current_password
            or expected_password_hash is None
            or user.password != expected_password_hash
        ):
            raise EmailVerificationError(
                "Invalid current password or credentials changed."
            )

        email = new_email.strip().lower()

        if email == current_email:
            raise EmailVerificationError(
                "New email must be different from current email."
            )

        purpose = EmailVerificationToken.Purpose.EMAIL_CHANGE

    else:

        email = current_email

        if profile.is_email_verified:
            raise EmailVerificationError(
                "Email address is already verified."
            )

        purpose = EmailVerificationToken.Purpose.VERIFICATION

    if not email or len(email) > 254:
        raise EmailVerificationError(
            "Please provide a valid email address."
        )

    try:
        validate_email(email)

    except ValidationError as exc:
        raise EmailVerificationError(
            "Invalid email address."
        ) from exc

    # Check normalized email uniqueness
    email_exists = (
        User.objects
        .annotate(normalized_email=Lower(Trim("email")))
        .filter(normalized_email=email)
        .exclude(pk=user.pk)
        .exists()
    )

    if email_exists:
        raise EmailVerificationError(
            "This email address is unavailable."
        )

    now = timezone.now()

    # Shared hourly rate limit
    recent_requests = EmailVerificationToken.objects.filter(
        user=user,
        created_at__gte=now - timedelta(hours=1),
    ).count()

    if recent_requests >= EMAIL_MAX_REQUESTS_PER_HOUR:
        raise EmailRateLimitError(
            "Email verification request limit reached."
        )

    # Shared resend cooldown
    latest_token = EmailVerificationToken.objects.filter(
        user=user
    ).order_by("-created_at").first()

    if latest_token:

        elapsed = (
            now - latest_token.created_at
        ).total_seconds()

        if elapsed < EMAIL_RESEND_SECONDS:
            raise EmailCooldownError(
                "Please wait before requesting another email."
            )

    # Invalidate previous open tokens
    EmailVerificationToken.objects.filter(
        user=user,
        consumed_at__isnull=True,
        invalidated_at__isnull=True,
    ).update(
        invalidated_at=now
    )

    raw_token = generate_email_token()

    verification = EmailVerificationToken.objects.create(
        user=user,
        email=email,
        purpose=purpose,
        previous_email=current_email,
        token_hash=hash_email_token(raw_token),
        expires_at=now + timedelta(
            minutes=EMAIL_TOKEN_EXPIRY_MINUTES
        ),
    )

    return verification, raw_token

# ==================================================
# REQUEST EMAIL VERIFICATION
# ==================================================

def request_email_verification(
    user_id,
    new_email=None,
    current_password=None,
):

    if transaction.get_connection().in_atomic_block:
        raise RuntimeError(
            "Email delivery must run outside an active transaction."
        )

    expected_password_hash = None

    # Password verification outside the database lock
    if new_email is not None:

        user = User.objects.filter(pk=user_id).first()

        if (
            user is None
            or not current_password
            or not user.check_password(current_password)
        ):
            raise EmailVerificationError(
                "Invalid current password."
            )

        expected_password_hash = user.password

    verification, raw_token = (
        create_email_verification_token(
            user_id=user_id,
            new_email=new_email,
            current_password=current_password,
            expected_password_hash=expected_password_hash,
        )
    )

    try:

        delivered = send_verification_email(
            email=verification.email,
            token=raw_token,
        )

        if not delivered:
            raise EmailDeliveryError(
                "Verification email delivery failed."
            )

    except EmailDeliveryError:

        EmailVerificationToken.objects.filter(
            pk=verification.pk,
            consumed_at__isnull=True,
            invalidated_at__isnull=True,
        ).update(
            invalidated_at=timezone.now()
        )

        raise

    return verification
# ==================================================
# CONFIRM EMAIL VERIFICATION
# ==================================================

def confirm_email_verification(token):

    if not isinstance(token, str):
        return False

    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        return False

    token_hash = hash_email_token(token)

    candidate = EmailVerificationToken.objects.filter(
        token_hash=token_hash
    ).values(
        "id",
        "user_id",
    ).first()

    if candidate is None:
        return False

    try:

        with transaction.atomic():

            # Lock user
            user = User.objects.select_for_update().filter(
                pk=candidate["user_id"]
            ).first()

            if user is None:
                return False

            # Lock profile
            profile = UserProfile.objects.select_for_update().filter(
                user=user
            ).first()

            if profile is None:
                return False

            if not is_email_verification_eligible(user, profile):
                return False

            # Lock verification token
            verification = (
                EmailVerificationToken.objects
                .select_for_update()
                .filter(
                    pk=candidate["id"],
                    user=user,
                    token_hash=token_hash,
                )
                .first()
            )

            if verification is None:
                return False

            now = timezone.now()

            # Token validity checks
            if verification.consumed_at is not None:
                return False

            if verification.invalidated_at is not None:
                return False

            if verification.expires_at <= now:
                return False

            current_email = (
                user.email or ""
            ).strip().lower()

            # Normal email verification
            if (
                verification.purpose
                == EmailVerificationToken.Purpose.VERIFICATION
            ):

                if profile.is_email_verified:
                    return False

                if verification.email != current_email:
                    return False

            # Email add/change verification
            elif (
                verification.purpose
                == EmailVerificationToken.Purpose.EMAIL_CHANGE
            ):

                # Reject outdated email change requests
                if verification.previous_email != current_email:
                    return False

                new_email = verification.email

                if not new_email or new_email == current_email:
                    return False

                # Recheck uniqueness before updating
                email_exists = (
                    User.objects
                    .annotate(
                        normalized_email=Lower(Trim("email"))
                    )
                    .filter(normalized_email=new_email)
                    .exclude(pk=user.pk)
                    .exists()
                )

                if email_exists:
                    return False

                # Update email only after verification
                user.email = new_email

                user.save(
                    update_fields=["email"]
                )

            else:
                return False

            # Mark email verified
            profile.is_email_verified = True

            profile.save(
                update_fields=[
                    "is_email_verified",
                    "updated_at",
                ]
            )

            # Consume token
            verification.consumed_at = now

            verification.save(
                update_fields=["consumed_at"]
            )

            # Invalidate remaining tokens
            EmailVerificationToken.objects.filter(
                user=user,
                consumed_at__isnull=True,
                invalidated_at__isnull=True,
            ).update(
                invalidated_at=now
            )

            return True

    except IntegrityError as exc:

        constraint_name = getattr(
            getattr(exc.__cause__, "diag", None),
            "constraint_name",
            None,
        )

        if constraint_name == "auth_user_email_normalized_unique":
            return False

        raise