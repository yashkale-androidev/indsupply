import hashlib

from rest_framework.throttling import SimpleRateThrottle

from core.services.auth_service import (
    normalize_login_identifier,
    InvalidCredentialsError,
)


class LoginIPThrottle(SimpleRateThrottle):

    scope = "login_ip"

    def get_cache_key(self, request, view):

        return self.cache_format % {
            "scope": self.scope,
            "ident": self.get_ident(request),
        }


class LoginAccountThrottle(SimpleRateThrottle):

    scope = "login_account"

    def get_cache_key(self, request, view):

        data = request.data

        if not isinstance(data, dict):
            return None

        if "identifier" in data:

            identifier = data.get("identifier")

            if not isinstance(identifier, str):
                return None

            try:
                identifier_type, normalized = (
                    normalize_login_identifier(identifier)
                )

            except InvalidCredentialsError:
                return None

            identifier = (
                f"customer:{identifier_type}:{normalized}"
            )

        else:

            username = data.get("username")

            if not isinstance(username, str):
                return None

            username = username.strip()

            if not username:
                return None

            identifier = f"staff:{username}"

        identifier_hash = hashlib.sha256(
            identifier.encode("utf-8")
        ).hexdigest()

        return self.cache_format % {
            "scope": self.scope,
            "ident": identifier_hash,
        }

class LoginOTPRequestThrottle(LoginIPThrottle):

    scope = "login_otp_request"


class LoginOTPVerifyThrottle(LoginIPThrottle):

    scope = "login_otp_verify"

class PasswordResetRequestThrottle(LoginIPThrottle):

    scope = "password_reset_request"

class PasswordResetVerifyThrottle(LoginIPThrottle):

    scope = "password_reset_verify"

class PasswordResetConfirmThrottle(LoginIPThrottle):

    scope = "password_reset_confirm"