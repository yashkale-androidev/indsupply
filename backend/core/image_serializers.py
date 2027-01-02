from django.conf import settings
from rest_framework import serializers

from core.models import ProductImages


class ProductImageSerializer(serializers.ModelSerializer):

    class Meta:
        model = ProductImages

        fields = (
            "id",
            "product",
            "image_url",
            "alt_text",
            "is_primary",
            "sort_order",
            "created_at",
        )

        read_only_fields = fields


class ProductImageUploadSerializer(serializers.Serializer):

    images = serializers.ListField(
        child=serializers.FileField(
            allow_empty_file=False
        ),
        min_length=1,
        max_length=settings.PRODUCT_MAX_IMAGES,
    )

    alt_text = serializers.CharField(
        max_length=255,
        allow_blank=True,
        required=False,
        default="",
    )

    is_primary = serializers.BooleanField(
        required=False,
        default=False,
    )


class ProductImageUpdateSerializer(serializers.Serializer):

    alt_text = serializers.CharField(
        max_length=255,
        allow_blank=True,
        required=False,
    )

    sort_order = serializers.IntegerField(
        min_value=0,
        max_value=1000000,
        required=False,
    )


class ProductImageReplaceSerializer(serializers.Serializer):

    image = serializers.FileField(
        allow_empty_file=False
    )