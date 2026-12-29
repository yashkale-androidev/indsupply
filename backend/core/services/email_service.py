import logging

from urllib.parse import urlencode

from django.conf import settings
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.core.exceptions import ValidationError


logger = logging.getLogger(__name__)


class EmailDeliveryError(Exception):
    pass


def send_email(recipient, subject, message):
    """Send an email using the configured Django mailer."""

    try:
        validate_email(recipient)

    except ValidationError as exc:
        raise EmailDeliveryError(
            "Invalid recipient email address."
        ) from exc

    backend = settings.MAILERS["default"]["BACKEND"]

    if not settings.DEBUG and backend in {
        "django.core.mail.backends.console.EmailBackend",
        "django.core.mail.backends.dummy.EmailBackend",
        "django.core.mail.backends.locmem.EmailBackend",
        "django.core.mail.backends.filebased.EmailBackend",
    }:
        raise EmailDeliveryError(
            "Development email backend is not allowed in production."
        )

    try:
        sent = send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient],
            fail_silently=False,
        )

    except Exception as exc:
        logger.error(
            "Email delivery failed: %s",
            type(exc).__name__,
        )

        raise EmailDeliveryError(
            "Unable to send email."
        ) from exc

    if sent != 1:
        raise EmailDeliveryError(
            "Email delivery failed."
        )

    return True


def send_verification_email(email, token):
    """Send a secure email verification link."""

    query = urlencode({"token": token})

    verification_url = (
        f"{settings.FRONTEND_URL}/verify-email#{query}"
    )

    subject = "Verify your IndSupply email address"

    message = (
        "Welcome to IndSupply!\n\n"
        "Please verify your email address using "
        "the following link:\n\n"
        f"{verification_url}\n\n"
        "This verification link is valid for 15 minutes "
        "and can only be used once.\n\n"
        "If you did not request this verification, "
        "please ignore this email.\n\n"
        "Regards,\n"
        "IndSupply Team"
    )

    return send_email(
        recipient=email,
        subject=subject,
        message=message,
    )