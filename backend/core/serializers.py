from rest_framework import serializers
from .models import Products, Categories, Brands, Suppliers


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


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Categories
        fields = "__all__"


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brands
        fields = "__all__"


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Suppliers
        fields = "__all__"