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

        serializer.save()

        return Response(
            {
                "message": "Registration successful. Mobile verification required.",
                "verification_required": True,
            },
            status=status.HTTP_201_CREATED,
        )