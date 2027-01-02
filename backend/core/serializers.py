import re

from uuid import uuid4

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction, IntegrityError
from django.db.models.functions import Lower, Trim
from django.utils import timezone

from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed

from rest_framework_simplejwt.serializers import (
    TokenObtainSerializer,
    TokenObtainPairSerializer,
    TokenRefreshSerializer,
)

from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.utils import get_md5_hash_password
from core.image_serializers import ProductImageSerializer

from .models import (
    Products,
    Categories,
    Brands,
    Suppliers,
    UserProfile,
    UserConsent,
    Businesses,
    BusinessMembers,
)
from core.services.auth_service import (
    authenticate_staff,
    InvalidCredentialsError,
)

from core.services.session_service import (
    issue_session_tokens,
    validate_session,
)



User = get_user_model()
class ProductSerializer(serializers.ModelSerializer):

    class Meta:
        model = Products
        fields = "__all__"

        read_only_fields = (
            "id",
            "created_at",
            "updated_at",
        )

        extra_kwargs = {
            "specifications": {"allow_null": False},
            "unit": {"allow_null": False, "allow_blank": False},
            "minimum_order_quantity": {"allow_null": False},
            "is_quote_required": {"allow_null": False},
            "is_active": {"allow_null": False},
        }

    def validate_base_price(self, value):
        if value < 0:
            raise serializers.ValidationError(
                "Base price cannot be negative."
            )
        return value

    def validate_minimum_order_quantity(self, value):
        if value < 1:
            raise serializers.ValidationError(
                "Minimum order quantity must be at least 1."
            )
        return value

    def validate_gst_percentage(self, value):
        if value is not None and not 0 <= value <= 100:
            raise serializers.ValidationError(
                "GST percentage must be between 0 and 100."
            )
        return value

    def validate_specifications(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError(
                "Specifications must be a JSON object."
            )
        return value


class CatalogMetadataUpdateMixin:

    def update(self, instance, validated_data):

        for field, value in validated_data.items():
            setattr(instance, field, value)

        if validated_data:

            instance.save(
                update_fields=list(validated_data.keys())
            )

        instance.refresh_from_db()

        return instance


class CategorySerializer(
    CatalogMetadataUpdateMixin,
    serializers.ModelSerializer,
):

    class Meta:
        model = Categories
        fields = "__all__"
        read_only_fields = (
            "image_url",
            "cloudinary_public_id",
        )


class BrandSerializer(
    CatalogMetadataUpdateMixin,
    serializers.ModelSerializer,
):

    class Meta:
        model = Brands
        fields = "__all__"
        read_only_fields = (
            "logo_url",
            "cloudinary_public_id",
        )

class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Suppliers
        fields = "__all__"

class CustomerRegistrationSerializer(serializers.Serializer):

    name = serializers.CharField(max_length=150)
    company = serializers.CharField(max_length=255)
    mobile = serializers.CharField(max_length=20)

    email = serializers.EmailField(
        required=False,
        allow_blank=True,
        default="",
    )

    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        max_length=128,
    )

    accept_terms = serializers.BooleanField(write_only=True)

    # ==========================================
    # Mobile Validation
    # ==========================================

    def validate_mobile(self, value):
        value = re.sub(r"[\s-]", "", value)

        if re.fullmatch(r"[6-9][0-9]{9}", value):
            value = "+91" + value

        if not re.fullmatch(r"\+[1-9][0-9]{7,14}", value):
            raise serializers.ValidationError(
                "Enter a valid mobile number."
            )

        if UserProfile.objects.filter(
            mobile_number=value
        ).exists():
            raise serializers.ValidationError(
                "Unable to register with this mobile number."
            )

        return value

    # ==========================================
    # Email Validation
    # ==========================================

    def validate_email(self, value):
        value = value.strip().lower()

        if value and User.objects.annotate(
            normalized_email=Lower(Trim("email"))
        ).filter(normalized_email=value).exists():
            raise serializers.ValidationError(
                "Unable to register with this email address."
            )

        return value

    # ==========================================
    # Terms Validation
    # ==========================================

    def validate_accept_terms(self, value):
        if not value:
            raise serializers.ValidationError(
                "You must accept the Terms and Conditions."
            )

        return value

    # ==========================================
    # Password Validation
    # ==========================================

    def validate(self, attrs):
        name_parts = attrs["name"].split(maxsplit=1)

        temporary_user = User(
            first_name=name_parts[0],
            last_name=name_parts[1] if len(name_parts) > 1 else "",
            email=attrs.get("email", ""),
        )

        try:
            validate_password(
                attrs["password"],
                user=temporary_user,
            )
        except DjangoValidationError as exc:
            raise serializers.ValidationError({
                "password": exc.messages
            })

        return attrs


    def create(self, validated_data):
        name = validated_data["name"]
        company = validated_data["company"]
        mobile = validated_data["mobile"]
        email = validated_data.get("email", "")
        password = validated_data["password"]

        name_parts = name.split(maxsplit=1)

        first_name = name_parts[0]
        last_name = name_parts[1] if len(name_parts) > 1 else ""

        try:
            with transaction.atomic():

                # 1. Get customer role
                customer_group = Group.objects.get(
                    name="CUSTOMER"
                )

                # 2. Create Django user
                user = User.objects.create_user(
                    username=f"customer_{uuid4().hex}",
                    first_name=first_name,
                    last_name=last_name,
                    email=email,
                    password=password,
                    is_active=False,
                    is_staff=False,
                    is_superuser=False,
                )

                # 3. Update automatically created profile
                profile, _ = UserProfile.objects.get_or_create(user=user)

                profile.mobile_number = mobile
                profile.is_mobile_verified = False
                profile.is_email_verified = False
                profile.account_status = (
                      UserProfile.AccountStatus.PENDING_VERIFICATION    )
                profile.save()

                # 4. Assign CUSTOMER role
                user.groups.add(customer_group)

                # 5. Create business account
                business = Businesses.objects.create(
                    legal_name=company,
                    display_name=company,
                    verification_status="unverified",
                    is_active=True,
                    created_at=timezone.now(),
                    updated_at=timezone.now(),
                )

                # 6. Create business membership
                BusinessMembers.objects.create(
                    business=business,
                    user=user,
                    role="owner",
                    is_active=True,
                    joined_at=timezone.now(),
                )

                # 7. Record terms acceptance
                UserConsent.objects.create(
                    user=user,
                    consent_type=UserConsent.ConsentType.TERMS,
                    version="dev-1.0",
                )

                return user

        except IntegrityError as exc:
            constraint = getattr(
                getattr(exc.__cause__, "diag", None),
                "constraint_name",
                None,
            )

            if constraint in (
                "auth_user_email_normalized_unique",
                "user_profiles_mobile_number_key",
            ):
                raise serializers.ValidationError({
                    "detail": "Unable to register with these details."
                }) from exc

            raise
class RegistrationOTPRequestSerializer(serializers.Serializer):

    registration_token = serializers.CharField(
        max_length=2048,
        write_only=True,
        trim_whitespace=False,
    )

class RegistrationOTPVerifySerializer(serializers.Serializer):

    registration_token = serializers.CharField(
        max_length=2048,
        write_only=True,
        trim_whitespace=False,
    )

    challenge_id = serializers.UUIDField()

    otp = serializers.RegexField(
        regex=r"\A[0-9]{6}\Z",
        write_only=True,
        trim_whitespace=False,
        error_messages={
            "invalid": "Enter a valid six-digit OTP."
        },
    )

class EmailVerificationRequestSerializer(serializers.Serializer):
    pass


class EmailVerificationConfirmSerializer(serializers.Serializer):

    token = serializers.RegexField(
        regex=r"\A[A-Za-z0-9_-]{43}\Z",
        min_length=43,
        max_length=43,
        write_only=True,
        trim_whitespace=False,
        error_messages={
            "invalid": "Invalid verification token."
        },
    )

class EmailChangeSerializer(serializers.Serializer):

    new_email = serializers.EmailField(
        max_length=254,
    )

    current_password = serializers.CharField(
        max_length=128,
        write_only=True,
        trim_whitespace=False,
    )

    def validate_new_email(self, value):

        return value.strip().lower()

class CustomerLoginSerializer(serializers.Serializer):

    identifier = serializers.CharField(
        max_length=254,
        trim_whitespace=True,
    )

    password = serializers.CharField(
        max_length=128,
        write_only=True,
        trim_whitespace=False,
    )

class StaffLoginSerializer(TokenObtainPairSerializer):

    @transaction.atomic
    def validate(self, attrs):

        try:

            user, profile, staff_roles = authenticate_staff(
                username=attrs[self.username_field],
                password=attrs["password"],
            )

        except InvalidCredentialsError as exc:

            raise AuthenticationFailed(
                "Invalid credentials."
            ) from exc

        self.user = user

        data = issue_session_tokens(user)

        data["user"] = {
            "id": user.pk,
            "name": user.get_full_name(),
            "username": user.get_username(),
            "email": user.email,
            "roles": sorted(staff_roles),
            "account_status": profile.account_status,
        }

        return data
class SecureTokenRefreshSerializer(TokenRefreshSerializer):

    @transaction.atomic
    def validate(self, attrs):

        refresh = self.token_class(attrs["refresh"])

        session, user = validate_session(
            refresh,
            lock=True,
        )

        data = super().validate(attrs)

        if "refresh" in data:

            rotated_refresh = self.token_class(
                data["refresh"]
            )

            session.refresh_jti = rotated_refresh[
                api_settings.JTI_CLAIM
            ]

            session.save(
                update_fields=["refresh_jti"]
            )

        return data

class LoginOTPRequestSerializer(serializers.Serializer):

    mobile_number = serializers.CharField(
        max_length=20
    )


class LoginOTPVerifySerializer(LoginOTPRequestSerializer):

    challenge_id = serializers.UUIDField()

    otp = serializers.RegexField(
        regex=r"\A[0-9]{6}\Z",
        min_length=6,
        max_length=6,
        write_only=True,
        trim_whitespace=False,
    )

class PasswordResetRequestSerializer(
    LoginOTPRequestSerializer
):
    pass

class PasswordResetVerifySerializer(
    LoginOTPVerifySerializer
):
    pass

class PasswordResetConfirmSerializer(serializers.Serializer):

    reset_token = serializers.RegexField(
        regex=r"\A[A-Za-z0-9_-]{43}\Z",
        min_length=43,
        max_length=43,
        write_only=True,
        trim_whitespace=False,
    )

    new_password = serializers.CharField(
        min_length=8,
        max_length=128,
        write_only=True,
        trim_whitespace=False,
    )

    confirm_password = serializers.CharField(
        min_length=8,
        max_length=128,
        write_only=True,
        trim_whitespace=False,
    )

    def validate(self, attrs):

        if attrs["new_password"] != attrs["confirm_password"]:

            raise serializers.ValidationError({
                "confirm_password": "Passwords do not match."
            })

        return attrs


class ProductListWithImageSerializer(ProductSerializer):

    primary_image_url = serializers.CharField(
        read_only=True,
        allow_null=True,
    )


class ProductDetailWithImagesSerializer(ProductSerializer):

    primary_image_url = serializers.SerializerMethodField()

    images = ProductImageSerializer(
        source="productimages_set",
        many=True,
        read_only=True,
    )

    def get_primary_image_url(self, obj):

        for image in obj.productimages_set.all():

            if image.is_primary:
                return image.image_url

        return None