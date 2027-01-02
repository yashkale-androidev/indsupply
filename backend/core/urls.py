from django.urls import path
from core.views import RegistrationOTPVerifyAPIView
from core.views import SecureTokenRefreshAPIView
from core.session_views import SecureTokenVerifyAPIView

from rest_framework_simplejwt.views import (
    TokenVerifyView,
)
from core.views import (
    EmailVerificationRequestAPIView,
    EmailVerificationConfirmAPIView,
)

from core.views import (
    CustomerLoginAPIView,
    StaffLoginAPIView,
)

from core.views import (
    LoginOTPRequestAPIView,
    LoginOTPVerifyAPIView,
)

from .views import (
    ProductListAPIView,
    ProductDetailAPIView,
    ProductCreateAPIView,
    ProductUpdateAPIView,
    ProductDeleteAPIView,

    CategoryListAPIView,
    CategoryDetailAPIView,
    CategoryCreateAPIView,
    CategoryUpdateAPIView,
    CategoryDeleteAPIView,

    BrandListAPIView,
    BrandDetailAPIView,
    BrandCreateAPIView,
    BrandUpdateAPIView,
    BrandDeleteAPIView,

    SupplierListAPIView,
    SupplierDetailAPIView,
    SupplierCreateAPIView,
    SupplierUpdateAPIView,
    SupplierDeleteAPIView,

    CustomerRegistrationAPIView,
    RegistrationOTPRequestAPIView,
)

from core.views import EmailChangeAPIView

from core.views import (
    PasswordResetRequestAPIView,
    PasswordResetVerifyAPIView,
    PasswordResetConfirmAPIView,
)

from core.session_views import (
    LogoutAPIView,
    LogoutAllAPIView,
    SessionActivityAPIView,
    CurrentUserAPIView,
    SecureTokenVerifyAPIView,
)

from core.image_views import (
    ProductImageListCreateAPIView,
    ProductImageDetailAPIView,
    ProductImagePrimaryAPIView,
    ProductImageReplaceAPIView,
)

from core.image_views import (
    CategoryImageAPIView,
    BrandLogoAPIView,
)

urlpatterns = [

    # ==========================================
    # Authentication APIs
    # ==========================================

    path('auth/verify/', SecureTokenVerifyAPIView.as_view(), name='token_verify'),
    


    # ==========================================
    # Product CRUD APIs
    # ==========================================

    path('products/', ProductListAPIView.as_view(), name='product-list'),
    path('products/<int:pk>/', ProductDetailAPIView.as_view(), name='product-detail'),
    path('products/create/', ProductCreateAPIView.as_view(), name='product-create'),
    path('products/update/<int:pk>/', ProductUpdateAPIView.as_view(), name='product-update'),
    path('products/delete/<int:pk>/', ProductDeleteAPIView.as_view(), name='product-delete'),


    # ==========================================
    # Category CRUD APIs
    # ==========================================

    path('categories/', CategoryListAPIView.as_view(), name='category-list'),
    path('categories/<int:pk>/', CategoryDetailAPIView.as_view(), name='category-detail'),
    path('categories/create/', CategoryCreateAPIView.as_view(), name='category-create'),
    path('categories/update/<int:pk>/', CategoryUpdateAPIView.as_view(), name='category-update'),
    path('categories/delete/<int:pk>/', CategoryDeleteAPIView.as_view(), name='category-delete'),


    # ==========================================
    # Brand CRUD APIs
    # ==========================================

    path('brands/', BrandListAPIView.as_view(), name='brand-list'),
    path('brands/<int:pk>/', BrandDetailAPIView.as_view(), name='brand-detail'),
    path('brands/create/', BrandCreateAPIView.as_view(), name='brand-create'),
    path('brands/update/<int:pk>/', BrandUpdateAPIView.as_view(), name='brand-update'),
    path('brands/delete/<int:pk>/', BrandDeleteAPIView.as_view(), name='brand-delete'),


    # ==========================================
    # Supplier CRUD APIs
    # ==========================================

    path('suppliers/', SupplierListAPIView.as_view(), name='supplier-list'),
    path('suppliers/<int:pk>/', SupplierDetailAPIView.as_view(), name='supplier-detail'),
    path('suppliers/create/', SupplierCreateAPIView.as_view(), name='supplier-create'),
    path('suppliers/update/<int:pk>/', SupplierUpdateAPIView.as_view(), name='supplier-update'),
    path('suppliers/delete/<int:pk>/', SupplierDeleteAPIView.as_view(), name='supplier-delete'),

    path(
    'auth/register/',
    CustomerRegistrationAPIView.as_view(),
    name='customer-register'
),
    path(
    "auth/registration/otp/request/",
    RegistrationOTPRequestAPIView.as_view(),
    name="registration-otp-request",
),
    path(
    "auth/registration/otp/verify/",
    RegistrationOTPVerifyAPIView.as_view(),
    name="registration-otp-verify",
),

path(
    "auth/email/verification/request/",
    EmailVerificationRequestAPIView.as_view(),
    name="email-verification-request",
),

path(
    "auth/email/verification/confirm/",
    EmailVerificationConfirmAPIView.as_view(),
    name="email-verification-confirm",
),

path(
    "auth/email/change/",
    EmailChangeAPIView.as_view(),
    name="email-change",
),

path(
    "auth/login/",
    CustomerLoginAPIView.as_view(),
    name="customer-login",
),

path(
    "auth/staff/login/",
    StaffLoginAPIView.as_view(),
    name="staff-login",
),

path(
    'auth/refresh/',
    SecureTokenRefreshAPIView.as_view(),
    name='token_refresh',
),

path(
    'auth/login/otp/request/',
    LoginOTPRequestAPIView.as_view(),
    name='login-otp-request',
),

path(
    'auth/login/otp/verify/',
    LoginOTPVerifyAPIView.as_view(),
    name='login-otp-verify',
),

path(
    'auth/password/reset/request/',
    PasswordResetRequestAPIView.as_view(),
    name='password-reset-request',
),

path(
    'auth/password/reset/verify/',
    PasswordResetVerifyAPIView.as_view(),
    name='password-reset-verify',
),

path(
    'auth/password/reset/confirm/',
    PasswordResetConfirmAPIView.as_view(),
    name='password-reset-confirm',
),

path(
    "auth/verify/",
    SecureTokenVerifyAPIView.as_view(),
    name="token_verify",
),

path(
    "auth/logout/",
    LogoutAPIView.as_view(),
    name="logout",
),

path(
    "auth/logout-all/",
    LogoutAllAPIView.as_view(),
    name="logout-all",
),

path(
    "auth/session/activity/",
    SessionActivityAPIView.as_view(),
    name="session-activity",
),

path(
    "auth/me/",
    CurrentUserAPIView.as_view(),
    name="current-user",
),

# Product image APIs

path(
    "products/<int:product_id>/images/",
    ProductImageListCreateAPIView.as_view(),
    name="product-images",
),

path(
    "products/<int:product_id>/images/<int:image_id>/",
    ProductImageDetailAPIView.as_view(),
    name="product-image-detail",
),

path(
    "products/<int:product_id>/images/<int:image_id>/primary/",
    ProductImagePrimaryAPIView.as_view(),
    name="product-image-primary",
),

path(
    "products/<int:product_id>/images/<int:image_id>/replace/",
    ProductImageReplaceAPIView.as_view(),
    name="product-image-replace",
),

path(
    "categories/<int:pk>/image/",
    CategoryImageAPIView.as_view(),
    name="category-image",
),

path(
    "brands/<int:pk>/logo/",
    BrandLogoAPIView.as_view(),
    name="brand-logo",
),

]
