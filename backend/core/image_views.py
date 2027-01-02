from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.permissions import AllowAny, SAFE_METHODS
from rest_framework.exceptions import NotFound, ValidationError

from core.models import Products, ProductImages

from core.permissions import IsPlatformAdmin

from core.image_serializers import (
    ProductImageSerializer,
    ProductImageUploadSerializer,
    ProductImageUpdateSerializer,
    ProductImageReplaceSerializer,
)

from core.services.product_image_service import (
    upload_product_images,
    update_product_image,
    set_primary_image,
    replace_product_image,
    delete_product_image,
)

from core.services.catalog_image_service import (
    replace_catalog_image,
    delete_catalog_image,
)

# ==================================================
# LIST AND UPLOAD IMAGES
# ==================================================

class ProductImageListCreateAPIView(APIView):

    parser_classes = [MultiPartParser, FormParser]

    def get_permissions(self):

        if self.request.method in SAFE_METHODS:
            return [AllowAny()]

        return [IsPlatformAdmin()]

    def get(self, request, product_id):

        products = Products.objects.filter(
            pk=product_id
        )

        if not IsPlatformAdmin().has_permission(request, self):

            products = products.filter(is_active=True)

        if not products.exists():
            raise NotFound("Product not found.")

        images = ProductImages.objects.filter(
            product_id=product_id
        ).order_by(
            "sort_order", "id"
        )

        return Response(
            ProductImageSerializer(
                images,
                many=True,
            ).data
        )

    def post(self, request, product_id):

        multiple = request.FILES.getlist("images")

        single = request.FILES.getlist("image")

        if multiple and single:

            raise ValidationError(
                "Use either image or images, not both."
            )

        serializer = ProductImageUploadSerializer(
            data={
                "images": multiple or single,
                "alt_text": request.data.get("alt_text", ""),
                "is_primary": request.data.get("is_primary", False),
            }
        )

        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data

        images = upload_product_images(
            product_id=product_id,
            files=data["images"],
            alt_text=data["alt_text"],
            make_primary=data["is_primary"],
        )

        return Response(
            {
                "message": "Images uploaded successfully.",
                "images": ProductImageSerializer(
                    images,
                    many=True,
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


# ==================================================
# UPDATE AND DELETE IMAGE
# ==================================================

class ProductImageDetailAPIView(APIView):

    permission_classes = [IsPlatformAdmin]

    def patch(self, request, product_id, image_id):

        serializer = ProductImageUpdateSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        if not serializer.validated_data:

            raise ValidationError(
                "At least one image field is required."
            )

        image = update_product_image(
            product_id,
            image_id,
            serializer.validated_data,
        )

        return Response(
            ProductImageSerializer(image).data
        )

    def delete(self, request, product_id, image_id):

        delete_product_image(
            product_id,
            image_id,
        )

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )


# ==================================================
# CHANGE PRIMARY IMAGE
# ==================================================

class ProductImagePrimaryAPIView(APIView):

    permission_classes = [IsPlatformAdmin]

    def post(self, request, product_id, image_id):

        image = set_primary_image(
            product_id,
            image_id,
        )

        return Response(
            ProductImageSerializer(image).data
        )


# ==================================================
# REPLACE IMAGE
# ==================================================

class ProductImageReplaceAPIView(APIView):

    permission_classes = [IsPlatformAdmin]

    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, product_id, image_id):

        files = request.FILES.getlist("image")

        if len(files) != 1:

            raise ValidationError(
                "Exactly one replacement image is required."
            )

        serializer = ProductImageReplaceSerializer(
            data={"image": files[0]}
        )

        serializer.is_valid(raise_exception=True)

        image = replace_product_image(
            product_id,
            image_id,
            serializer.validated_data["image"],
        )

        return Response(
            ProductImageSerializer(image).data
        )
        
class CatalogImageAPIView(APIView):

    permission_classes = [IsPlatformAdmin]

    parser_classes = [MultiPartParser, FormParser]

    asset_type = None

    url_field = None

    def post(self, request, pk):

        files = request.FILES.getlist("image")

        if len(files) != 1:

            raise ValidationError(
                "Exactly one image is required."
            )

        serializer = ProductImageReplaceSerializer(
            data={"image": files[0]}
        )

        serializer.is_valid(raise_exception=True)

        obj = replace_catalog_image(
            asset_type=self.asset_type,
            object_id=pk,
            uploaded_file=serializer.validated_data["image"],
        )

        return Response({
            "id": obj.pk,
            self.url_field: getattr(obj, self.url_field),
            "message": "Image updated successfully.",
        })

    def delete(self, request, pk):

        delete_catalog_image(
            self.asset_type,
            pk,
        )

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )


class CategoryImageAPIView(CatalogImageAPIView):

    asset_type = "category"

    url_field = "image_url"


class BrandLogoAPIView(CatalogImageAPIView):

    asset_type = "brand"

    url_field = "logo_url"