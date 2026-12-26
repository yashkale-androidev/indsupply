from django.core import signing

from core.models import UserProfile


REGISTRATION_TOKEN_SALT = "indsupply.registration.v1"
REGISTRATION_TOKEN_MAX_AGE = 1800


class RegistrationSessionError(Exception):
    pass


def is_pending_registration(user, profile):

    return (
        not user.is_active
        and not user.is_staff
        and not user.is_superuser
        and not profile.is_mobile_verified
        and profile.account_status
        == UserProfile.AccountStatus.PENDING_VERIFICATION
        and user.groups.filter(name="CUSTOMER").exists()
    )


def create_registration_token(user):

    return signing.dumps(
        {"user_id": user.pk},
        salt=REGISTRATION_TOKEN_SALT,
    )


def decode_registration_token(token):

    try:
        payload = signing.loads(
            token,
            salt=REGISTRATION_TOKEN_SALT,
            max_age=REGISTRATION_TOKEN_MAX_AGE,
        )

        user_id = payload.get("user_id")

        if type(user_id) is not int or user_id <= 0:
            raise RegistrationSessionError(
                "Invalid registration session."
            )

        return user_id

    except signing.SignatureExpired as exc:
        raise RegistrationSessionError(
            "Registration session has expired."
        ) from exc

    except signing.BadSignature as exc:
        raise RegistrationSessionError(
            "Invalid registration session."
        ) from exc