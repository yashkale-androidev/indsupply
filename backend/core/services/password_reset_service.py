import hashlib
import secrets
import hmac
import re

from uuid import uuid4
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.utils import timezone
from core.services.session_service import revoke_sessions

from core.models import (
    UserProfile,
    OTPChallenge,
    PasswordResetToken,
    EmailVerificationToken,
)

from core.services.auth_service import (
    normalize_login_identifier,
    is_customer_login_eligible,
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

RESET_TOKEN_EXPIRY_MINUTES = 10

# ==================================================
# TOKEN SECURITY
# ==================================================

def generate_reset_token():

    return secrets.token_urlsafe(32)

def hash_reset_token(token):

    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()

def get_password_fingerprint(user):

    return hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        f"password-reset:v1:{user.password}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

# ==================================================
# MOBILE NORMALIZATION
# ==================================================

def normalize_reset_mobile(mobile_number):

    identifier_type, mobile = normalize_login_identifier(
        mobile_number
    )

    if identifier_type != "mobile":

        raise InvalidCredentialsError(
            "Invalid mobile number."
        )

    return mobile

# ==================================================
# PASSWORD RESET OTP REQUEST
# ==================================================

def request_password_reset_otp(mobile_number):

    mobile = normalize_reset_mobile(mobile_number)

    fake_challenge_id = uuid4()

    user = User.objects.select_related(
        "profile"
    ).filter(
        profile__mobile_number=mobile
    ).first()

    if user is None:
        return fake_challenge_id

    if not is_customer_login_eligible(
        user, user.profile
    ):
        return fake_challenge_id

    try:

        challenge = request_otp(
            user=user,
            mobile_number=mobile,
            purpose=OTPChallenge.Purpose.PASSWORD_RESET,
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

        return fake_challenge_id

# ==================================================
# VERIFY OTP AND ISSUE RESET TOKEN
# ==================================================

@transaction.atomic
def verify_password_reset_otp(
    mobile_number,
    challenge_id,
    otp,
):

    try:

        mobile = normalize_reset_mobile(mobile_number)

    except InvalidCredentialsError:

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
        purpose=OTPChallenge.Purpose.PASSWORD_RESET,
        otp=otp,
    )

    if not is_valid:
        return None

    now = timezone.now()

    # Invalidate previous reset tokens
    PasswordResetToken.objects.filter(
        user=user,
        consumed_at__isnull=True,
        invalidated_at__isnull=True,
    ).update(
        invalidated_at=now
    )

    raw_token = generate_reset_token()

    PasswordResetToken.objects.create(
        user=user,
        mobile_number=mobile,
        token_hash=hash_reset_token(raw_token),
        password_fingerprint=get_password_fingerprint(user),
        expires_at=now + timedelta(
            minutes=RESET_TOKEN_EXPIRY_MINUTES
        ),
    )

    return raw_token

# ==================================================
# CONFIRM PASSWORD RESET
# ==================================================
@transaction.atomic
def confirm_password_reset(
    reset_token,
    new_password,
):

    if not isinstance(reset_token, str):
        return False

    if not re.fullmatch(
        r"[A-Za-z0-9_-]{43}",
        reset_token,
    ):
        return False

    token_hash = hash_reset_token(reset_token)

    candidate = PasswordResetToken.objects.filter(
        token_hash=token_hash
    ).values("id", "user_id").first()

    if candidate is None:
        return False

    # Lock order: user -> profile -> reset token

    user = User.objects.select_for_update().filter(
        pk=candidate["user_id"]
    ).first()

    if user is None:
        return False

    profile = UserProfile.objects.select_for_update().filter(
        user_id=user.pk
    ).first()

    if profile is None:
        return False

    if not is_customer_login_eligible(user, profile):
        return False

    token = PasswordResetToken.objects.select_for_update().filter(
        pk=candidate["id"],
        user=user,
    ).first()

    if token is None:
        return False

    now = timezone.now()

    if (
        token.consumed_at is not None
        or token.invalidated_at is not None
        or token.expires_at <= now
    ):
        return False

    if token.mobile_number != profile.mobile_number:
        return False

    if not hmac.compare_digest(
        token.password_fingerprint,
        get_password_fingerprint(user),
    ):
        return False

    # Apply Django password security rules
    validate_password(new_password, user=user)

    # Securely hash and update password
    user.set_password(new_password)

    user.save(update_fields=["password"])

    # Revoke all existing user sessions
    revoke_sessions(user_id=user.pk)

    # Consume the current reset token
    token.consumed_at = now

    token.save(update_fields=["consumed_at"])

    # Invalidate remaining password reset tokens
    PasswordResetToken.objects.filter(
        user=user,
        consumed_at__isnull=True,
        invalidated_at__isnull=True,
    ).update(
        invalidated_at=now
    )

    # Invalidate outstanding OTP challenges
    OTPChallenge.objects.filter(
        user=user,
        consumed_at__isnull=True,
        invalidated_at__isnull=True,
    ).update(
        invalidated_at=now
    )

    # Invalidate pending email changes
    EmailVerificationToken.objects.filter(
        user=user,
        purpose=EmailVerificationToken.Purpose.EMAIL_CHANGE,
        consumed_at__isnull=True,
        invalidated_at__isnull=True,
    ).update(
        invalidated_at=now
    )

    return True