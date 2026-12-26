from django.contrib.auth import get_user_model

from core.models import OTPChallenge, UserProfile

from core.services.registration_service import (
    decode_registration_token,
    RegistrationSessionError,
)

from core.services.otp_service import request_otp


User = get_user_model()


def request_registration_otp(registration_token):

    # Decode and validate signed registration token
    user_id = decode_registration_token(
        registration_token
    )

    # Fetch user and profile in a single query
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

    # Generate and deliver registration OTP
    challenge = request_otp(
        user=user,
        mobile_number=profile.mobile_number,
        purpose=OTPChallenge.Purpose.REGISTRATION,
    )

    return challenge