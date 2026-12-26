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
# ==========================================
# PRODUCT APIs
# ==========================================

class ProductListAPIView(generics.ListAPIView):
    queryset = Products.objects.filter(is_active=True)
    serializer_class = ProductSerializer
    permission_classes = [AllowAny]


class ProductDetailAPIView(generics.RetrieveAPIView):
    queryset = Products.objects.filter(is_active=True)
    serializer_class = ProductSerializer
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