
from django.shortcuts import render
from rest_framework import generics
from .models import Products, Categories,Brands,Suppliers
from .serializers import ProductSerializer, CategorySerializer, BrandSerializer, SupplierSerializer


# Get all products
class ProductListAPIView(generics.ListAPIView):
    queryset = Products.objects.all()
    serializer_class = ProductSerializer


# Get single product by ID
class ProductDetailAPIView(generics.RetrieveAPIView):
    queryset = Products.objects.all()
    serializer_class = ProductSerializer
class ProductCreateAPIView(generics.CreateAPIView):
    queryset = Products.objects.all()
    serializer_class = ProductSerializer
class ProductUpdateAPIView(generics.UpdateAPIView):
    queryset = Products.objects.all()
    serializer_class = ProductSerializer
class ProductDeleteAPIView(generics.DestroyAPIView):
    queryset = Products.objects.all()
    serializer_class = ProductSerializer

# Category CRUD APIs

class CategoryListAPIView(generics.ListAPIView):
    queryset = Categories.objects.all()
    serializer_class = CategorySerializer


class CategoryDetailAPIView(generics.RetrieveAPIView):
    queryset = Categories.objects.all()
    serializer_class = CategorySerializer


class CategoryCreateAPIView(generics.CreateAPIView):
    queryset = Categories.objects.all()
    serializer_class = CategorySerializer


class CategoryUpdateAPIView(generics.UpdateAPIView):
    queryset = Categories.objects.all()
    serializer_class = CategorySerializer


class CategoryDeleteAPIView(generics.DestroyAPIView):
    queryset = Categories.objects.all()
    serializer_class = CategorySerializer

# Brand CRUD APIs

class BrandListAPIView(generics.ListAPIView):
    queryset = Brands.objects.all()
    serializer_class = BrandSerializer


class BrandDetailAPIView(generics.RetrieveAPIView):
    queryset = Brands.objects.all()
    serializer_class = BrandSerializer


class BrandCreateAPIView(generics.CreateAPIView):
    queryset = Brands.objects.all()
    serializer_class = BrandSerializer


class BrandUpdateAPIView(generics.UpdateAPIView):
    queryset = Brands.objects.all()
    serializer_class = BrandSerializer


class BrandDeleteAPIView(generics.DestroyAPIView):
    queryset = Brands.objects.all()
    serializer_class = BrandSerializer


# Supplier CRUD APIs

class SupplierListAPIView(generics.ListAPIView):
    queryset = Suppliers.objects.all()
    serializer_class = SupplierSerializer


class SupplierDetailAPIView(generics.RetrieveAPIView):
    queryset = Suppliers.objects.all()
    serializer_class = SupplierSerializer


class SupplierCreateAPIView(generics.CreateAPIView):
    queryset = Suppliers.objects.all()
    serializer_class = SupplierSerializer


class SupplierUpdateAPIView(generics.UpdateAPIView):
    queryset = Suppliers.objects.all()
    serializer_class = SupplierSerializer


class SupplierDeleteAPIView(generics.DestroyAPIView):
    queryset = Suppliers.objects.all()
    serializer_class = SupplierSerializer
