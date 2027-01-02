from uuid import UUID

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from rest_framework.exceptions import AuthenticationFailed

from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.utils import get_md5_hash_password

from rest_framework_simplejwt.token_blacklist.models import (
    OutstandingToken,
    BlacklistedToken,
)

from core.models import AuthSession, UserProfile


User = get_user_model()

STAFF_ROLES = {"ADMIN", "SUPPLIER", "AGENT"}


def get_session_type(user, profile):

    if (
        not user.is_active
        or profile is None
        or profile.account_status
        != UserProfile.AccountStatus.ACTIVE
    ):
        raise AuthenticationFailed("Invalid session.")

    roles = set(
        user.groups.values_list("name", flat=True)
    )

    if "CUSTOMER" in roles:

        if (
            user.is_staff
            or user.is_superuser
            or not profile.is_mobile_verified
            or roles.intersection(STAFF_ROLES)
        ):
            raise AuthenticationFailed("Invalid session.")

        return AuthSession.SessionType.CUSTOMER

    if roles.intersection(STAFF_ROLES):
        return AuthSession.SessionType.STAFF

    raise AuthenticationFailed("Invalid session.")


@transaction.atomic
def issue_session_tokens(user):

    user = User.objects.select_for_update().get(
        pk=user.pk
    )

    profile = UserProfile.objects.select_for_update().filter(
        user_id=user.pk
    ).first()

    session_type = get_session_type(user, profile)

    now = timezone.now()

    policy = settings.AUTH_SESSION_POLICY[session_type]

    refresh = RefreshToken.for_user(user)

    session = AuthSession.objects.create(
        user=user,
        session_type=session_type,
        refresh_jti=refresh[api_settings.JTI_CLAIM],
        last_activity_at=now,
        expires_at=now + policy["maximum_lifetime"],
    )

    refresh["sid"] = str(session.pk)

    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


def validate_session(token, lock=False):

    try:
        session_id = UUID(str(token["sid"]))
        user_id = int(token[api_settings.USER_ID_CLAIM])

    except (KeyError, ValueError, TypeError) as exc:
        raise AuthenticationFailed(
            "Invalid session."
        ) from exc

    if lock:

        user = User.objects.select_for_update().filter(
            pk=user_id
        ).first()

        profile = UserProfile.objects.select_for_update().filter(
            user_id=user_id
        ).first()

        session = AuthSession.objects.select_for_update().filter(
            pk=session_id,
            user_id=user_id,
        ).first()

    else:

        session = AuthSession.objects.select_related(
            "user__profile"
        ).filter(
            pk=session_id,
            user_id=user_id,
        ).first()

        user = session.user if session else None

        profile = (
            getattr(user, "profile", None)
            if user else None
        )

    if session is None or user is None:
        raise AuthenticationFailed("Invalid session.")

    now = timezone.now()

    if (
        session.revoked_at is not None
        or session.expires_at <= now
    ):
        raise AuthenticationFailed("Session expired.")

    current_type = get_session_type(user, profile)

    if current_type != session.session_type:
        raise AuthenticationFailed("Invalid session.")

    policy = settings.AUTH_SESSION_POLICY[
        session.session_type
    ]

    if (
        session.last_activity_at + policy["idle_timeout"]
        <= now
    ):
        raise AuthenticationFailed("Session expired.")

    if api_settings.CHECK_REVOKE_TOKEN:

        if token.get(api_settings.REVOKE_TOKEN_CLAIM) != (
            get_md5_hash_password(user.password)
        ):
            raise AuthenticationFailed("Invalid session.")

    if token.get(api_settings.TOKEN_TYPE_CLAIM) == "refresh":

        if token.get(api_settings.JTI_CLAIM) != (
            session.refresh_jti
        ):
            raise AuthenticationFailed("Invalid session.")

    return session, user


@transaction.atomic
def record_session_activity(token):

    session, user = validate_session(token, lock=True)

    now = timezone.now()

    if (
        now - session.last_activity_at
        >= settings.AUTH_SESSION_ACTIVITY_INTERVAL
    ):
        session.last_activity_at = now

        session.save(
            update_fields=["last_activity_at"]
        )

    return session


@transaction.atomic
def revoke_sessions(user_id, session_id=None):

    User.objects.select_for_update().get(pk=user_id)

    queryset = AuthSession.objects.select_for_update().filter(
        user_id=user_id,
        revoked_at__isnull=True,
    )

    if session_id is not None:
        queryset = queryset.filter(pk=session_id)

    sessions = list(queryset)

    if not sessions:
        return 0

    now = timezone.now()

    session_ids = [session.pk for session in sessions]

    refresh_jtis = [
        session.refresh_jti for session in sessions
    ]

    AuthSession.objects.filter(
        pk__in=session_ids
    ).update(revoked_at=now)

    outstanding_tokens = list(
        OutstandingToken.objects.filter(
            user_id=user_id,
            jti__in=refresh_jtis,
        )
    )

    BlacklistedToken.objects.bulk_create(
        [
            BlacklistedToken(token=token)
            for token in outstanding_tokens
        ],
        ignore_conflicts=True,
    )

    return len(sessions)