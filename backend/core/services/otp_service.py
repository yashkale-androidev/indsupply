
import secrets
import hmac
import hashlib
import re

from uuid import uuid4
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from core.models import OTPChallenge, UserProfile

from core.services.sms_service import (
    send_otp_sms,
    SMSDeliveryError
)

from core.services.registration_service import (
    is_pending_registration,
    RegistrationSessionError,
)

from core.services.auth_service import (
    is_customer_login_eligible,
    InvalidCredentialsError,
)


OTP_LENGTH = 6
OTP_EXPIRY_MINUTES = 5
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_SECONDS = 60
OTP_MAX_REQUESTS_PER_HOUR = 5
OTP_MAX_REQUESTS_PER_DAY = 10


def generate_otp():
    """Generate a cryptographically secure six-digit OTP."""

    return f"{secrets.randbelow(10 ** OTP_LENGTH):06d}"


def hash_otp(otp, challenge_id, mobile_number, purpose):
    """Generate a challenge-specific keyed OTP hash."""

    message = (
        f"otp:v1:{challenge_id}:{mobile_number}:{purpose}:{otp}"
    ).encode("utf-8")

    secret_key = settings.SECRET_KEY.encode("utf-8")

    return hmac.new(
        secret_key,
        message,
        hashlib.sha256
    ).hexdigest()


def verify_otp_hash(
    otp, stored_hash, challenge_id, mobile_number, purpose
):
    """Compare submitted OTP against the stored hash."""

    if not isinstance(otp, str):
        return False

    if not re.fullmatch(r"[0-9]{6}", otp):
        return False

    calculated_hash = hash_otp(
        otp,
        challenge_id,
        mobile_number,
        purpose
    )

    return hmac.compare_digest(
        calculated_hash,
        stored_hash
    )


class OTPCooldownError(Exception):
    pass


@transaction.atomic
def create_otp_challenge(user, mobile_number, purpose):

    if purpose not in OTPChallenge.Purpose.values:
        raise ValueError("Invalid OTP purpose.")

    # Lock user to prevent concurrent OTP generation
    User = get_user_model()

    user = User.objects.select_for_update().get(pk=user.pk)

    profile = UserProfile.objects.select_for_update().get(
        user=user
    )

    if profile.mobile_number != mobile_number:
        raise ValueError("Mobile number mismatch.")

    # Registration-specific account eligibility
    if purpose == OTPChallenge.Purpose.REGISTRATION:

        if not is_pending_registration(user, profile):
            raise RegistrationSessionError(
                "Account is not eligible for registration verification."
            )
    # Login-specific account eligibility
        # Login and password reset eligibility
    if purpose in (
        OTPChallenge.Purpose.LOGIN,
        OTPChallenge.Purpose.PASSWORD_RESET,
    ):

        if not is_customer_login_eligible(user, profile):
            raise InvalidCredentialsError(
                "Invalid credentials."
            )

        if not is_customer_login_eligible(user, profile):
            raise InvalidCredentialsError(
                "Invalid credentials."
            )

    now = timezone.now()

    # Rate limiting across all OTP purposes
    hourly_requests = OTPChallenge.objects.filter(
        mobile_number=mobile_number,
        created_at__gte=now - timedelta(hours=1)
    ).count()

    if hourly_requests >= OTP_MAX_REQUESTS_PER_HOUR:
        raise OTPRateLimitError(
            "Hourly OTP request limit reached."
        )

    daily_requests = OTPChallenge.objects.filter(
        mobile_number=mobile_number,
        created_at__gte=now - timedelta(hours=24)
    ).count()

    if daily_requests >= OTP_MAX_REQUESTS_PER_DAY:
        raise OTPRateLimitError(
            "Daily OTP request limit reached."
        )

    # Check resend cooldown
    latest_challenge = OTPChallenge.objects.filter(
        user=user,
        mobile_number=mobile_number,
        purpose=purpose
    ).order_by("-created_at").first()

    if latest_challenge:
        elapsed = (
            now - latest_challenge.created_at
        ).total_seconds()

        if elapsed < OTP_RESEND_SECONDS:
            raise OTPCooldownError(
                "Please wait before requesting another OTP."
            )

    # Invalidate previous unused OTPs
    OTPChallenge.objects.filter(
        user=user,
        mobile_number=mobile_number,
        purpose=purpose,
        consumed_at__isnull=True,
        invalidated_at__isnull=True
    ).update(invalidated_at=now)

    # Generate new OTP
    challenge_id = uuid4()
    otp = generate_otp()

    # Create database record
    challenge = OTPChallenge.objects.create(
        id=challenge_id,
        user=user,
        mobile_number=mobile_number,
        purpose=purpose,
        otp_hash=hash_otp(
            otp,
            challenge_id,
            mobile_number,
            purpose
        ),
        attempts=0,
        max_attempts=OTP_MAX_ATTEMPTS,
        expires_at=now + timedelta(
            minutes=OTP_EXPIRY_MINUTES
        )
    )

    return challenge, otp


def _verify_locked_otp_challenge(
    user,
    profile,
    challenge_id,
    mobile_number,
    purpose,
    otp,
):
    """
    Verify OTP using already locked user and profile.

    Caller must hold both row locks inside an
    active database transaction.
    """

    if not transaction.get_connection().in_atomic_block:
        raise RuntimeError(
            "OTP verification requires an active transaction."
        )

    if profile.user_id != user.pk:
        return False

    if profile.mobile_number != mobile_number:
        return False

    challenge = OTPChallenge.objects.select_for_update().filter(
        pk=challenge_id,
        user=user,
        mobile_number=mobile_number,
        purpose=purpose,
    ).first()

    if challenge is None:
        return False

    now = timezone.now()

    if challenge.consumed_at is not None:
        return False

    if challenge.invalidated_at is not None:
        return False

    if challenge.expires_at <= now:
        return False

    if challenge.attempts >= challenge.max_attempts:
        return False

    is_valid = verify_otp_hash(
        otp,
        challenge.otp_hash,
        challenge.pk,
        mobile_number,
        purpose,
    )

    if not is_valid:
        challenge.attempts += 1
        challenge.save(update_fields=["attempts"])

        return False

    challenge.consumed_at = now
    challenge.save(update_fields=["consumed_at"])

    return True


@transaction.atomic
def verify_otp_challenge(
    user,
    challenge_id,
    mobile_number,
    purpose,
    otp,
):
    User = get_user_model()

    user = User.objects.select_for_update().get(
        pk=user.pk
    )

    profile = UserProfile.objects.select_for_update().get(
        user=user
    )

    return _verify_locked_otp_challenge(
        user=user,
        profile=profile,
        challenge_id=challenge_id,
        mobile_number=mobile_number,
        purpose=purpose,
        otp=otp,
    )

class OTPRateLimitError(Exception):
    pass


def request_otp(user, mobile_number, purpose):

    # Ensure database commit happens before SMS delivery
    if transaction.get_connection().in_atomic_block:
        raise RuntimeError(
            "OTP delivery must run outside an active transaction."
        )

    challenge, otp = create_otp_challenge(
        user=user,
        mobile_number=mobile_number,
        purpose=purpose
    )

    try:
        delivered = send_otp_sms(
            mobile_number=mobile_number,
            otp=otp,
            purpose=purpose
        )

        if not delivered:
            raise SMSDeliveryError("OTP delivery failed.")

    except SMSDeliveryError:

        OTPChallenge.objects.filter(
            pk=challenge.pk,
            consumed_at__isnull=True,
            invalidated_at__isnull=True
        ).update(
            invalidated_at=timezone.now()
        )

        raise

    return challenge
