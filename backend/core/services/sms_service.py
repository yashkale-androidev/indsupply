import re

from django.conf import settings


class SMSDeliveryError(Exception):
    pass


def send_sms(mobile_number, message):

    if not re.fullmatch(r"\+[1-9][0-9]{7,14}", mobile_number):
        raise SMSDeliveryError("Invalid mobile number.")

    provider = settings.SMS_PROVIDER

    # Local development provider
    if provider == "console":

        if not settings.DEBUG:
            raise SMSDeliveryError(
                "Console SMS is not allowed in production."
            )

        print("\n========== DEVELOPMENT SMS ==========")
        print(f"To: {mobile_number}")
        print(f"Message: {message}")
        print("=====================================\n")

        return True

    raise SMSDeliveryError(
        "SMS provider is not configured."
    )


def send_otp_sms(mobile_number, otp, purpose):

    purpose_messages = {
        "registration": "mobile verification",
        "login": "login",
        "password_reset": "password reset"
    }

    if purpose not in purpose_messages:
        raise SMSDeliveryError("Invalid OTP purpose.")

    if not isinstance(otp, str) or not re.fullmatch(r"[0-9]{6}", otp):
        raise SMSDeliveryError("Invalid OTP format.")

    action = purpose_messages[purpose]

    message = (
        f"Your IndSupply OTP for {action} is {otp}. "
        "Valid for 5 minutes. Do not share this OTP."
    )

    return send_sms(mobile_number, message)