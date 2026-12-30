import re

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.core.validators import validate_email
from django.core.exceptions import ValidationError
from django.db.models.functions import Lower, Trim

from core.models import UserProfile
from rest_framework_simplejwt.tokens import RefreshToken
from django.db import transaction
from django.contrib.auth.hashers import is_password_usable

User = get_user_model()


class InvalidCredentialsError(Exception):
    pass


# Used to reduce timing differences for nonexistent accounts.
DUMMY_PASSWORD_HASH = make_password(
    "indsupply-dummy-authentication-password"
)


# ==================================================
# IDENTIFIER NORMALIZATION
# ==================================================

def normalize_login_identifier(identifier):

    identifier = identifier.strip()

    if "@" in identifier:

        email = identifier.lower()

        try:
            validate_email(email)

        except ValidationError as exc:
            raise InvalidCredentialsError(
                "Invalid credentials."
            ) from exc

        return "email", email

    mobile = re.sub(r"[\s-]", "", identifier)

    # Convert Indian mobile number to E.164 format
    if re.fullmatch(r"[0-9]{10}", mobile):
        mobile = f"+91{mobile}"

    if not re.fullmatch(r"\+[1-9][0-9]{7,14}", mobile):
        raise InvalidCredentialsError(
            "Invalid credentials."
        )

    return "mobile", mobile


# ==================================================
# CUSTOMER LOOKUP
# ==================================================

def find_customer(identifier_type, identifier):

    queryset = User.objects.select_related("profile")

    if identifier_type == "email":

        return (
            queryset
            .annotate(
                normalized_email=Lower(Trim("email"))
            )
            .filter(normalized_email=identifier)
            .first()
        )

    return queryset.filter(
        profile__mobile_number=identifier
    ).first()


# ==================================================
# ACCOUNT ELIGIBILITY
# ==================================================

def is_customer_login_eligible(user, profile):

    roles = set(
        user.groups.values_list("name", flat=True)
    )

    return (
        user.is_active
        and not user.is_staff
        and not user.is_superuser
        and profile.is_mobile_verified
        and profile.account_status
        == UserProfile.AccountStatus.ACTIVE
        and "CUSTOMER" in roles
        and not roles.intersection(
            {"ADMIN", "SUPPLIER", "AGENT"}
        )
    )
# ==================================================
# CUSTOMER PASSWORD AUTHENTICATION
# ==================================================

def authenticate_customer(identifier, password):

    try:
        identifier_type, normalized_identifier = (
            normalize_login_identifier(identifier)
        )

    except InvalidCredentialsError:
        check_password(password, DUMMY_PASSWORD_HASH)
        raise

    user = find_customer(
        identifier_type=identifier_type,
        identifier=normalized_identifier,
    )

    if user is None or not is_password_usable(user.password):
        check_password(password, DUMMY_PASSWORD_HASH)
        raise InvalidCredentialsError("Invalid credentials.")

    password_hash = user.password

    if not check_password(password, password_hash):
        raise InvalidCredentialsError("Invalid credentials.")

    with transaction.atomic():

        user = User.objects.select_for_update().filter(
            pk=user.pk
        ).first()

        if user is None or user.password != password_hash:
            raise InvalidCredentialsError("Invalid credentials.")

        profile = UserProfile.objects.select_for_update().filter(
            user_id=user.pk
        ).first()

        if profile is None:
            raise InvalidCredentialsError("Invalid credentials.")

        if not is_customer_login_eligible(user, profile):
            raise InvalidCredentialsError("Invalid credentials.")

        if user.groups.filter(
            name__in=["ADMIN", "SUPPLIER", "AGENT"]
        ).exists():
            raise InvalidCredentialsError("Invalid credentials.")

        if identifier_type == "email":

            if (
                not profile.is_email_verified
                or user.email.strip().lower() != normalized_identifier
            ):
                raise InvalidCredentialsError("Invalid credentials.")

        elif profile.mobile_number != normalized_identifier:
            raise InvalidCredentialsError("Invalid credentials.")

        return user
# ==================================================
# JWT TOKEN GENERATION
# ==================================================

def generate_customer_tokens(user):

    profile = getattr(user, "profile", None)

    if profile is None:
        raise InvalidCredentialsError(
            "Invalid credentials."
        )

    if not is_customer_login_eligible(user, profile):
        raise InvalidCredentialsError(
            "Invalid credentials."
        )

    refresh = RefreshToken.for_user(user)

    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }

# ==================================================
# STAFF PASSWORD AUTHENTICATION
# ==================================================

def authenticate_staff(username, password):

    user = User.objects.filter(
        username=username
    ).first()

    if user is None or not is_password_usable(user.password):

        check_password(password, DUMMY_PASSWORD_HASH)

        raise InvalidCredentialsError(
            "Invalid credentials."
        )

    password_hash = user.password

    if not check_password(password, password_hash):

        raise InvalidCredentialsError(
            "Invalid credentials."
        )

    with transaction.atomic():

        user = User.objects.select_for_update().filter(
            pk=user.pk
        ).first()

        if (
            user is None
            or not user.is_active
            or user.password != password_hash
            or user.username != username
        ):
            raise InvalidCredentialsError(
                "Invalid credentials."
            )

        profile = UserProfile.objects.select_for_update().filter(
            user_id=user.pk
        ).first()

        if (
            profile is None
            or profile.account_status
            != UserProfile.AccountStatus.ACTIVE
        ):
            raise InvalidCredentialsError(
                "Invalid credentials."
            )

        roles = set(
            user.groups.values_list("name", flat=True)
        )

        staff_roles = roles.intersection(
            {"ADMIN", "SUPPLIER", "AGENT"}
        )

        if "CUSTOMER" in roles or not staff_roles:

            raise InvalidCredentialsError(
                "Invalid credentials."
            )

        return user, profile, sorted(staff_roles)