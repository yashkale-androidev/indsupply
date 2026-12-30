from uuid import uuid4

from django.contrib.auth import get_user_model
from django.db import transaction

from core.models import OTPChallenge, UserProfile

from core.services.auth_service import (
    normalize_login_identifier,
    is_customer_login_eligible,
    generate_customer_tokens,
    InvalidCredentialsError,
)

from core.services.otp_service import (
    request_otp,
    _verify_locked_otp_challenge,
    OTPCooldownError,
    OTPRateLimitError,
)

from core.services.sms_service import SMSDeliveryError


User = get_user_model()


# ==================================================
# LOGIN OTP REQUEST
# ==================================================

def request_login_otp(mobile_number):

    identifier_type, mobile = normalize_login_identifier(
        mobile_number
    )

    if identifier_type != "mobile":
        raise InvalidCredentialsError(
            "Invalid mobile number."
        )

    # Default response ID for ineligible accounts.
    challenge_id = uuid4()

    user = User.objects.select_related("profile").filter(
        profile__mobile_number=mobile
    ).first()

    if user is None:
        return challenge_id

    if not is_customer_login_eligible(user, user.profile):
        return challenge_id

    try:

        challenge = request_otp(
            user=user,
            mobile_number=mobile,
            purpose=OTPChallenge.Purpose.LOGIN,
        )

        return challenge.pk

    except (
        InvalidCredentialsError,
        OTPCooldownError,
        OTPRateLimitError,
        SMSDeliveryError,
        ValueError,
        User.DoesNotExist,
        UserProfile.DoesNotExist,
    ):
        return challenge_id


# ==================================================
# LOGIN OTP VERIFICATION
# ==================================================

@transaction.atomic
def verify_login_otp(
    mobile_number,
    challenge_id,
    otp,
):

    try:

        identifier_type, mobile = normalize_login_identifier(
            mobile_number
        )

    except InvalidCredentialsError:
        return None

    if identifier_type != "mobile":
        return None

    candidate = UserProfile.objects.filter(
        mobile_number=mobile
    ).values("user_id").first()

    if candidate is None:
        return None

    user = User.objects.select_for_update().filter(
        pk=candidate["user_id"]
    ).first()

    if user is None:
        return None

    profile = UserProfile.objects.select_for_update().filter(
        user_id=user.pk
    ).first()

    if profile is None:
        return None

    if profile.mobile_number != mobile:
        return None

    if not is_customer_login_eligible(user, profile):
        return None

    is_valid = _verify_locked_otp_challenge(
        user=user,
        profile=profile,
        challenge_id=challenge_id,
        mobile_number=mobile,
        purpose=OTPChallenge.Purpose.LOGIN,
        otp=otp,
    )

    if not is_valid:
        return None

    tokens = generate_customer_tokens(user)

    return {
        **tokens,
        "user": {
            "id": user.pk,
            "name": user.get_full_name(),
            "email": user.email,
            "mobile": profile.mobile_number,
            "role": "CUSTOMER",
            "is_mobile_verified": profile.is_mobile_verified,
            "is_email_verified": profile.is_email_verified,
            "account_status": profile.account_status,
        },
    }