
from django.urls import path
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

)

urlpatterns = [
    path('products/', ProductListAPIView.as_view(), name='product-list'),
    path('products/<int:pk>/', ProductDetailAPIView.as_view(), name='product-detail'),
    path('products/create/', ProductCreateAPIView.as_view(), name='product-create'),
    path('products/update/<int:pk>/', ProductUpdateAPIView.as_view(), name='product-update'),
    path('products/delete/<int:pk>/', ProductDeleteAPIView.as_view(), name='product-delete'),

     # Category CRUD URLs
    path('categories/', CategoryListAPIView.as_view(), name='category-list'),
    path('categories/<int:pk>/', CategoryDetailAPIView.as_view(), name='category-detail'),
    path('categories/create/', CategoryCreateAPIView.as_view(), name='category-create'),
    path('categories/update/<int:pk>/', CategoryUpdateAPIView.as_view(), name='category-update'),
    path('categories/delete/<int:pk>/', CategoryDeleteAPIView.as_view(), name='category-delete'),

        # Brand CRUD URLs
    path('brands/', BrandListAPIView.as_view(), name='brand-list'),
    path('brands/<int:pk>/', BrandDetailAPIView.as_view(), name='brand-detail'),
    path('brands/create/', BrandCreateAPIView.as_view(), name='brand-create'),
    path('brands/update/<int:pk>/', BrandUpdateAPIView.as_view(), name='brand-update'),
    path('brands/delete/<int:pk>/', BrandDeleteAPIView.as_view(), name='brand-delete'),

        # Supplier CRUD URLs
    path('suppliers/', SupplierListAPIView.as_view(), name='supplier-list'),
    path('suppliers/<int:pk>/', SupplierDetailAPIView.as_view(), name='supplier-detail'),
    path('suppliers/create/', SupplierCreateAPIView.as_view(), name='supplier-create'),
    path('suppliers/update/<int:pk>/', SupplierUpdateAPIView.as_view(), name='supplier-update'),
    path('suppliers/delete/<int:pk>/', SupplierDeleteAPIView.as_view(), name='supplier-delete'),
]
