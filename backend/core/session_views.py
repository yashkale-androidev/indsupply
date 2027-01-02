from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.services.session_service import (
    revoke_sessions,
    record_session_activity,
    validate_session,
)

from rest_framework_simplejwt.tokens import (
    AccessToken,
    RefreshToken,
    UntypedToken,
)

from rest_framework_simplejwt.serializers import (
    TokenVerifySerializer,
)

from rest_framework_simplejwt.views import TokenVerifyView
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.exceptions import InvalidToken


class LogoutAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        revoke_sessions(
            user_id=request.user.pk,
            session_id=request.auth["sid"],
        )

        return Response({
            "message": "Logged out successfully."
        })


class LogoutAllAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        count = revoke_sessions(
            user_id=request.user.pk
        )

        return Response({
            "message": "Logged out from all devices.",
            "sessions_revoked": count,
        })


class SessionActivityAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        session = record_session_activity(request.auth)

        return Response({
            "message": "Activity recorded.",
            "session_expires_at": session.expires_at,
        })


class CurrentUserAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        user = request.user
        profile = user.profile

        roles = list(
            user.groups.values_list("name", flat=True)
        )

        return Response({
            "user": {
                "id": user.pk,
                "name": user.get_full_name(),
                "username": user.get_username(),
                "email": user.email,
                "mobile": profile.mobile_number,
                "roles": sorted(roles),
                "is_mobile_verified": profile.is_mobile_verified,
                "is_email_verified": profile.is_email_verified,
                "account_status": profile.account_status,
            }
        })


class SecureTokenVerifySerializer(TokenVerifySerializer):

    def validate(self, attrs):

        raw_token = attrs["token"]

        untyped = UntypedToken(raw_token)

        token_type = untyped.get(
            api_settings.TOKEN_TYPE_CLAIM
        )

        if token_type == "access":
            token = AccessToken(raw_token)

        elif token_type == "refresh":
            token = RefreshToken(raw_token)

        else:
            raise InvalidToken("Invalid token type.")

        validate_session(token)

        return {}


class SecureTokenVerifyAPIView(TokenVerifyView):

    serializer_class = SecureTokenVerifySerializer