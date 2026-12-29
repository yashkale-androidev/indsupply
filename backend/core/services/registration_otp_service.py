from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from core.models import OTPChallenge, UserProfile

from core.services.registration_service import (
    decode_registration_token,
    RegistrationSessionError,
    is_pending_registration,
)

from core.services.otp_service import (
    request_otp,
    _verify_locked_otp_challenge,
)


User = get_user_model()


# ==================================================
# REGISTRATION OTP REQUEST
# ==================================================

def request_registration_otp(registration_token):

    user_id = decode_registration_token(
        registration_token
    )

    user = User.objects.select_related(
        "profile"
    ).filter(pk=user_id).first()

    if user is None:
        raise RegistrationSessionError(
            "Invalid registration session."
        )

    try:
        profile = user.profile

    except UserProfile.DoesNotExist as exc:
        raise RegistrationSessionError(
            "Invalid registration session."
        ) from exc

    if not profile.mobile_number:
        raise RegistrationSessionError(
            "Invalid registration session."
        )

    challenge = request_otp(
        user=user,
        mobile_number=profile.mobile_number,
        purpose=OTPChallenge.Purpose.REGISTRATION,
    )

    return challenge


# ==================================================
# REGISTRATION OTP VERIFICATION
# ==================================================

def verify_registration_otp(
    registration_token,
    challenge_id,
    otp,
):

    # Validate token before opening a database transaction
    user_id = decode_registration_token(
        registration_token
    )

    with transaction.atomic():

        # Lock user
        user = User.objects.select_for_update().filter(
            pk=user_id
        ).first()

        if user is None:
            return False

        # Lock profile
        profile = UserProfile.objects.select_for_update().filter(
            user=user
        ).first()

        if profile is None:
            return False

        # Validate account eligibility
        if not is_pending_registration(user, profile):
            return False

        if not profile.mobile_number:
            return False

        # Reuse existing locks
        is_valid = _verify_locked_otp_challenge(
            user=user,
            profile=profile,
            challenge_id=challenge_id,
            mobile_number=profile.mobile_number,
            purpose=OTPChallenge.Purpose.REGISTRATION,
            otp=otp,
        )

        if not is_valid:
            return False

        # Verify mobile
        profile.is_mobile_verified = True

        profile.account_status = (
            UserProfile.AccountStatus.ACTIVE
        )

        profile.save(
            update_fields=[
                "is_mobile_verified",
                "account_status",
                "updated_at",
            ]
        )

        # Activate account
        user.is_active = True
        user.save(update_fields=["is_active"])

        # Invalidate remaining registration OTPs
        OTPChallenge.objects.filter(
            user=user,
            purpose=OTPChallenge.Purpose.REGISTRATION,
            consumed_at__isnull=True,
            invalidated_at__isnull=True,
        ).update(
            invalidated_at=timezone.now()
        )

        return True