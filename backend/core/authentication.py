from rest_framework_simplejwt.authentication import (
    JWTAuthentication,
)

from core.services.session_service import validate_session


class SessionJWTAuthentication(JWTAuthentication):

    def get_user(self, validated_token):

        session, user = validate_session(
            validated_token
        )

        return user