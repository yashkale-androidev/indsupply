from core.throttles import LoginIPThrottle
from rest_framework import generics
from rest_framework.permissions import AllowAny
from .permissions import IsPlatformAdmin
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny

from .serializers import CustomerRegistrationSerializer

from .models import Products, Categories, Brands, Suppliers

from .serializers import (
    ProductSerializer,
    CategorySerializer,
    BrandSerializer,
    SupplierSerializer,
)
from core.services.registration_service import (
    create_registration_token,
)

from .serializers import RegistrationOTPRequestSerializer

from core.services.registration_otp_service import (
    request_registration_otp,
)

from core.services.registration_service import (
    RegistrationSessionError,
)

from core.services.otp_service import (
    OTPCooldownError,
    OTPRateLimitError,
    OTP_EXPIRY_MINUTES,
    OTP_RESEND_SECONDS,
)

from core.services.sms_service import SMSDeliveryError
from core.serializers import (
    RegistrationOTPVerifySerializer,
)

from core.services.registration_otp_service import (
    verify_registration_otp,
)

from core.serializers import (
    EmailVerificationRequestSerializer,
    EmailVerificationConfirmSerializer,
)

from core.services.email_verification_service import (
    request_email_verification,
    confirm_email_verification,
    EmailVerificationError,
    EmailCooldownError,
    EmailRateLimitError,
    EMAIL_TOKEN_EXPIRY_MINUTES,
    EMAIL_RESEND_SECONDS,
)

from core.services.email_service import EmailDeliveryError

from rest_framework.permissions import IsAuthenticated

from core.serializers import EmailChangeSerializer

from core.serializers import CustomerLoginSerializer

from core.services.auth_service import (
    authenticate_customer,
    generate_customer_tokens,
    InvalidCredentialsError,
)

from rest_framework_simplejwt.views import TokenObtainPairView
from core.serializers import StaffLoginSerializer
from django.db import transaction

from rest_framework_simplejwt.views import TokenRefreshView
from core.serializers import SecureTokenRefreshSerializer

from core.throttles import (
    LoginIPThrottle,
    LoginAccountThrottle,
)

from core.serializers import (
    LoginOTPRequestSerializer,
    LoginOTPVerifySerializer,
)

from core.services.login_otp_service import (
    request_login_otp,
    verify_login_otp,
)

from core.throttles import (
    LoginOTPRequestThrottle,
    LoginOTPVerifyThrottle,
)

from django.core.exceptions import (
    ValidationError as DjangoValidationError,
)

from core.serializers import (
    PasswordResetRequestSerializer,
    PasswordResetVerifySerializer,
    PasswordResetConfirmSerializer,
)

from core.services.password_reset_service import (
    request_password_reset_otp,
    verify_password_reset_otp,
    confirm_password_reset,
)

from core.throttles import (
    PasswordResetRequestThrottle,
    PasswordResetVerifyThrottle,
    PasswordResetConfirmThrottle,
)

from core.services.product_image_service import (
    delete_product_with_images,
)

from django.db.models import OuterRef, Subquery, Prefetch

from core.models import ProductImages

from core.serializers import (
    ProductListWithImageSerializer,
    ProductDetailWithImagesSerializer,
)

from core.services.catalog_image_service import (
    delete_catalog_object,
)

# ==========================================
# PRODUCT APIs
# ==========================================

class ProductListAPIView(generics.ListAPIView):

    queryset = Products.objects.annotate(
        primary_image_url=Subquery(
            ProductImages.objects.filter(
                product_id=OuterRef("pk"),
                is_primary=True,
            ).values("image_url")[:1]
        )
    )

    serializer_class = ProductListWithImageSerializer

    permission_classes = [AllowAny]


class ProductDetailAPIView(generics.RetrieveAPIView):

    queryset = Products.objects.prefetch_related(
        Prefetch(
            "productimages_set",
            queryset=ProductImages.objects.order_by(
                "sort_order", "id"
            ),
        )
    )

    serializer_class = ProductDetailWithImagesSerializer

    permission_classes = [AllowAny]


class ProductCreateAPIView(generics.CreateAPIView):
    queryset = Products.objects.all()
    serializer_class = ProductSerializer
    permission_classes = [IsPlatformAdmin]


class ProductUpdateAPIView(generics.UpdateAPIView):
    queryset = Products.objects.all()
    serializer_class = ProductSerializer
    permission_classes = [IsPlatformAdmin]


class ProductDeleteAPIView(generics.DestroyAPIView):
    queryset = Products.objects.all()
    serializer_class = ProductSerializer
    permission_classes = [IsPlatformAdmin]
    def perform_destroy(self, instance):

     delete_product_with_images(instance.pk)


# ==========================================
# CATEGORY APIs
# ==========================================

class CategoryListAPIView(generics.ListAPIView):
    queryset = Categories.objects.filter(is_active=True)
    serializer_class = CategorySerializer
    permission_classes = [AllowAny]


class CategoryDetailAPIView(generics.RetrieveAPIView):
    queryset = Categories.objects.filter(is_active=True)
    serializer_class = CategorySerializer
    permission_classes = [AllowAny]

    def perform_destroy(self, instance):

        delete_catalog_object(
            "category",
            instance.pk,
        )

class CategoryCreateAPIView(generics.CreateAPIView):
    queryset = Categories.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsPlatformAdmin]


class CategoryUpdateAPIView(generics.UpdateAPIView):
    queryset = Categories.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsPlatformAdmin]


class CategoryDeleteAPIView(generics.DestroyAPIView):
    queryset = Categories.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsPlatformAdmin]


# ==========================================
# BRAND APIs
# ==========================================

class BrandListAPIView(generics.ListAPIView):
    queryset = Brands.objects.filter(is_active=True)
    serializer_class = BrandSerializer
    permission_classes = [AllowAny]


class BrandDetailAPIView(generics.RetrieveAPIView):
    queryset = Brands.objects.filter(is_active=True)
    serializer_class = BrandSerializer
    permission_classes = [AllowAny]


class BrandCreateAPIView(generics.CreateAPIView):
    queryset = Brands.objects.all()
    serializer_class = BrandSerializer
    permission_classes = [IsPlatformAdmin]


class BrandUpdateAPIView(generics.UpdateAPIView):
    queryset = Brands.objects.all()
    serializer_class = BrandSerializer
    permission_classes = [IsPlatformAdmin]


class BrandDeleteAPIView(generics.DestroyAPIView):
    queryset = Brands.objects.all()
    serializer_class = BrandSerializer
    permission_classes = [IsPlatformAdmin]
    def perform_destroy(self, instance):

        delete_catalog_object(
            "brand",
            instance.pk,
        )


# ==========================================
# SUPPLIER APIs
# ==========================================

class SupplierListAPIView(generics.ListAPIView):
    queryset = Suppliers.objects.all()
    serializer_class = SupplierSerializer
    permission_classes = [IsPlatformAdmin]


class SupplierDetailAPIView(generics.RetrieveAPIView):
    queryset = Suppliers.objects.all()
    serializer_class = SupplierSerializer
    permission_classes = [IsPlatformAdmin]


class SupplierCreateAPIView(generics.CreateAPIView):
    queryset = Suppliers.objects.all()
    serializer_class = SupplierSerializer
    permission_classes = [IsPlatformAdmin]


class SupplierUpdateAPIView(generics.UpdateAPIView):
    queryset = Suppliers.objects.all()
    serializer_class = SupplierSerializer
    permission_classes = [IsPlatformAdmin]


class SupplierDeleteAPIView(generics.DestroyAPIView):
    queryset = Suppliers.objects.all()
    serializer_class = SupplierSerializer
    permission_classes = [IsPlatformAdmin]

class CustomerRegistrationAPIView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):

        serializer = CustomerRegistrationSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        user = serializer.save()

        registration_token = create_registration_token(user)

        return Response(
            {
                "message": (
                    "Registration successful. "
                    "Mobile verification required."
                ),
                "verification_required": True,
                "registration_token": registration_token,
                "registration_token_expires_in": 1800,
            },
            status=status.HTTP_201_CREATED,
        )
class RegistrationOTPRequestAPIView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):

        serializer = RegistrationOTPRequestSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        registration_token = serializer.validated_data[
            "registration_token"
        ]

        try:

            challenge = request_registration_otp(
                registration_token
            )

        except (RegistrationSessionError, ValueError):

            return Response(
                {
                    "detail": "Invalid or expired registration session."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        except OTPCooldownError:

            return Response(
                {
                    "detail": "Please wait before requesting another OTP."
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        except OTPRateLimitError:

            return Response(
                {
                    "detail": "OTP request limit reached. Try again later."
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        except SMSDeliveryError:

            return Response(
                {
                    "detail": "Unable to send OTP. Please try again later."
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "message": "OTP sent successfully.",
                "challenge_id": str(challenge.id),
                "expires_in": OTP_EXPIRY_MINUTES * 60,
                "resend_after": OTP_RESEND_SECONDS,
            },
            status=status.HTTP_200_OK,
        )

# ==================================================
# REGISTRATION OTP VERIFICATION API
# ==================================================

class RegistrationOTPVerifyAPIView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):

        serializer = RegistrationOTPVerifySerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data

        try:
            verified = verify_registration_otp(
                registration_token=data["registration_token"],
                challenge_id=data["challenge_id"],
                otp=data["otp"],
            )

        except RegistrationSessionError:

            return Response(
                {
                    "detail": (
                        "Invalid or expired registration session."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not verified:

            return Response(
                {
                    "detail": (
                        "Invalid or expired OTP, or verification "
                        "is no longer available."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "message": (
                    "Mobile verified successfully. "
                    "Your account is now active."
                ),
                "is_mobile_verified": True,
                "account_status": "active",
                "login_required": True,
            },
            status=status.HTTP_200_OK,
        )
class EmailVerificationRequestAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        serializer = EmailVerificationRequestSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        try:
            request_email_verification(
                user_id=request.user.pk
            )

        except EmailVerificationError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        except EmailCooldownError:
            return Response(
                {
                    "detail": (
                        "Please wait before requesting "
                        "another verification email."
                    )
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        except EmailRateLimitError:
            return Response(
                {
                    "detail": (
                        "Email verification request limit "
                        "reached. Try again later."
                    )
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        except EmailDeliveryError:
            return Response(
                {
                    "detail": (
                        "Unable to send verification email. "
                        "Please try again later."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "message": (
                    "Verification email sent successfully."
                ),
                "expires_in": EMAIL_TOKEN_EXPIRY_MINUTES * 60,
                "resend_after": EMAIL_RESEND_SECONDS,
            },
            status=status.HTTP_200_OK,
        )
class EmailVerificationConfirmAPIView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):

        serializer = EmailVerificationConfirmSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        verified = confirm_email_verification(
            token=serializer.validated_data["token"]
        )

        if not verified:
            return Response(
                {
                    "detail": (
                        "Invalid or expired verification token."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "message": "Email verified successfully.",
                "is_email_verified": True,
            },
            status=status.HTTP_200_OK,
        )
class EmailChangeAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        serializer = EmailChangeSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data

        try:

            request_email_verification(
                user_id=request.user.pk,
                new_email=data["new_email"],
                current_password=data["current_password"],
            )

        except EmailVerificationError as exc:

            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        except EmailCooldownError:

            return Response(
                {
                    "detail": (
                        "Please wait before requesting "
                        "another verification email."
                    )
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        except EmailRateLimitError:

            return Response(
                {
                    "detail": (
                        "Email verification request "
                        "limit reached."
                    )
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        except EmailDeliveryError:

            return Response(
                {
                    "detail": (
                        "Unable to send verification email."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "message": (
                    "Verification email sent to your new "
                    "email address. Your current email "
                    "will remain unchanged until verification."
                ),
                "verification_required": True,
                "expires_in": EMAIL_TOKEN_EXPIRY_MINUTES * 60,
                "resend_after": EMAIL_RESEND_SECONDS,
            },
            status=status.HTTP_200_OK,
        )

class CustomerLoginAPIView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [
    LoginIPThrottle,
    LoginAccountThrottle,
]

    def post(self, request):

        serializer = CustomerLoginSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data

        try:

            with transaction.atomic():

                user = authenticate_customer(
                    identifier=data["identifier"],
                    password=data["password"],
                )

                tokens = generate_customer_tokens(user)

        except InvalidCredentialsError:

            return Response(
                {"detail": "Invalid credentials."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        profile = user.profile

        return Response(
            {
                "message": "Login successful.",
                "access": tokens["access"],
                "refresh": tokens["refresh"],
                "user": {
                    "id": user.pk,
                    "name": user.get_full_name(),
                    "email": user.email,
                    "mobile": profile.mobile_number,
                    "role": "CUSTOMER",
                    "is_mobile_verified": (
                        profile.is_mobile_verified
                    ),
                    "is_email_verified": (
                        profile.is_email_verified
                    ),
                    "account_status": profile.account_status,
                },
            },
            status=status.HTTP_200_OK,
        )

class StaffLoginAPIView(TokenObtainPairView):

    serializer_class = StaffLoginSerializer
    throttle_classes = [
    LoginIPThrottle,
    LoginAccountThrottle,
]
class SecureTokenRefreshAPIView(TokenRefreshView):

    serializer_class = SecureTokenRefreshSerializer


class LoginOTPRequestAPIView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [LoginOTPRequestThrottle]

    def post(self, request):

        serializer = LoginOTPRequestSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        try:

            challenge_id = request_login_otp(
                mobile_number=serializer.validated_data[
                    "mobile_number"
                ]
            )

        except InvalidCredentialsError:

            return Response(
                {"message": "Invalid mobile number."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "message": (
                    "If your account is eligible, "
                    "an OTP will be sent."
                ),
                "challenge_id": str(challenge_id),
                "expires_in": 300,
                "resend_after": 60,
            },
            status=status.HTTP_200_OK,
        )


class LoginOTPVerifyAPIView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [LoginOTPVerifyThrottle]

    def post(self, request):

        serializer = LoginOTPVerifySerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        result = verify_login_otp(
            **serializer.validated_data
        )

        if result is None:

            return Response(
                {"message": "Invalid or expired OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "message": "Login successful.",
                **result,
            },
            status=status.HTTP_200_OK,
        )

class PasswordResetRequestAPIView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [PasswordResetRequestThrottle]

    def post(self, request):

        serializer = PasswordResetRequestSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        try:

            challenge_id = request_password_reset_otp(
                **serializer.validated_data
            )

        except InvalidCredentialsError:

            return Response(
                {"message": "Invalid mobile number."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "message": (
                    "If your account is eligible, "
                    "an OTP will be sent."
                ),
                "challenge_id": str(challenge_id),
                "expires_in": 300,
                "resend_after": 60,
            },
            status=status.HTTP_200_OK,
        )

class PasswordResetVerifyAPIView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [PasswordResetVerifyThrottle]

    def post(self, request):

        serializer = PasswordResetVerifySerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        reset_token = verify_password_reset_otp(
            **serializer.validated_data
        )

        if reset_token is None:

            return Response(
                {"message": "Invalid or expired OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "message": "OTP verified successfully.",
                "reset_token": reset_token,
                "expires_in": 600,
            },
            status=status.HTTP_200_OK,
        )

class PasswordResetConfirmAPIView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [PasswordResetConfirmThrottle]

    def post(self, request):

        serializer = PasswordResetConfirmSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        try:

            success = confirm_password_reset(
                reset_token=serializer.validated_data[
                    "reset_token"
                ],
                new_password=serializer.validated_data[
                    "new_password"
                ],
            )

        except DjangoValidationError as exc:

            return Response(
                {"new_password": exc.messages},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not success:

            return Response(
                {
                    "message": (
                        "Invalid or expired password reset token."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "message": "Password reset successfully.",
                "login_required": True,
            },
            status=status.HTTP_200_OK,
        )