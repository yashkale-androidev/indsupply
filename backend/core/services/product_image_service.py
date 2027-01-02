import logging

from uuid import uuid4

from django.conf import settings
from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from rest_framework.exceptions import (
    APIException,
    NotFound,
    ValidationError,
)

from core.models import Products, ProductImages

from core.services.cloudinary_service import (
    configure_cloudinary,
    prepare_image,
    upload_image,
    ImageValidationError,
    ImageStorageError,
)

from core.services.media_cleanup_service import (
    enqueue_image_cleanup,
)


logger = logging.getLogger(__name__)


class ImageStorageUnavailable(APIException):

    status_code = 503
    default_detail = "Image storage is temporarily unavailable."


def get_product(product_id, lock=False):

    queryset = Products.objects.all()

    if lock:
        queryset = queryset.select_for_update()

    product = queryset.filter(pk=product_id).first()

    if product is None:
        raise NotFound("Product not found.")

    return product


def get_product_image(product_id, image_id):

    image = ProductImages.objects.filter(
        pk=image_id,
        product_id=product_id,
    ).first()

    if image is None:
        raise NotFound("Product image not found.")

    return image


def check_capacity(product_id, new_count):

    existing_count = ProductImages.objects.filter(
        product_id=product_id
    ).count()

    if existing_count + new_count > settings.PRODUCT_MAX_IMAGES:

        raise ValidationError(
            f"Maximum {settings.PRODUCT_MAX_IMAGES} images are allowed per product."
        )


def upload_product_file(product_id, uploaded_file, pending_ids):

    try:

        with prepare_image(uploaded_file) as prepared:

            configure_cloudinary()

            public_id = (
                f"indsupply/products/{product_id}/{uuid4().hex}"
            )

            pending_ids.append(public_id)

            return upload_image(
                prepared_image=prepared,
                public_id=public_id,
            )

    except ImageValidationError as exc:

        raise ValidationError({
            "image": str(exc)
        }) from exc

    except ImageStorageError as exc:

        raise ImageStorageUnavailable() from exc


def cleanup_failed_uploads(public_ids):

    for public_id in public_ids:

        try:
            enqueue_image_cleanup(public_id)

        except Exception:

            logger.error(
                "Failed to queue image cleanup: %s",
                public_id,
            )


# ==================================================
# SINGLE AND MULTIPLE IMAGE UPLOAD
# ==================================================

def upload_product_images(
    product_id,
    files,
    alt_text="",
    make_primary=False,
):

    get_product(product_id)

    if not files:
        raise ValidationError("At least one image is required.")

    check_capacity(product_id, len(files))

    pending_ids = []
    uploaded_assets = []

    try:

        for file in files:

            asset = upload_product_file(
                product_id,
                file,
                pending_ids,
            )

            uploaded_assets.append(asset)

        with transaction.atomic():

            product = get_product(
                product_id,
                lock=True,
            )

            check_capacity(product_id, len(files))

            queryset = ProductImages.objects.filter(
                product_id=product_id
            )

            max_order = queryset.aggregate(
                value=Max("sort_order")
            )["value"]

            start_order = (
                0 if max_order is None else max_order + 1
            )

            has_primary = queryset.filter(
                is_primary=True
            ).exists()

            assign_primary = make_primary or not has_primary

            if assign_primary:

                queryset.filter(
                    is_primary=True
                ).update(is_primary=False)

            images = []

            for index, asset in enumerate(uploaded_assets):

                image = ProductImages.objects.create(
                    product=product,
                    image_url=asset["image_url"],
                    cloudinary_public_id=asset["public_id"],
                    alt_text=alt_text,
                    is_primary=assign_primary and index == 0,
                    sort_order=start_order + index,
                    created_at=timezone.now(),
                )

                images.append(image)

        return images

    except Exception:

        cleanup_failed_uploads(pending_ids)

        raise


# ==================================================
# UPDATE IMAGE METADATA
# ==================================================

@transaction.atomic
def update_product_image(product_id, image_id, data):

    get_product(product_id, lock=True)

    image = get_product_image(
        product_id,
        image_id,
    )

    for field in ("alt_text", "sort_order"):

        if field in data:
            setattr(image, field, data[field])

    fields = [
        field
        for field in ("alt_text", "sort_order")
        if field in data
    ]

    if fields:
        image.save(update_fields=fields)

    return image


# ==================================================
# SET PRIMARY IMAGE
# ==================================================

@transaction.atomic
def set_primary_image(product_id, image_id):

    get_product(product_id, lock=True)

    image = get_product_image(
        product_id,
        image_id,
    )

    ProductImages.objects.filter(
        product_id=product_id,
        is_primary=True,
    ).exclude(
        pk=image.id
    ).update(
        is_primary=False
    )

    image.is_primary = True

    image.save(update_fields=["is_primary"])

    return image


# ==================================================
# REPLACE IMAGE
# ==================================================

def replace_product_image(
    product_id,
    image_id,
    uploaded_file,
):

    get_product_image(product_id, image_id)

    pending_ids = []

    try:

        asset = upload_product_file(
            product_id,
            uploaded_file,
            pending_ids,
        )

        with transaction.atomic():

            get_product(product_id, lock=True)

            image = get_product_image(
                product_id,
                image_id,
            )

            old_public_id = image.cloudinary_public_id

            image.image_url = asset["image_url"]

            image.cloudinary_public_id = asset["public_id"]

            image.save(update_fields=[
                "image_url",
                "cloudinary_public_id",
            ])

            enqueue_image_cleanup(old_public_id)

        return image

    except Exception:

        cleanup_failed_uploads(pending_ids)

        raise


# ==================================================
# DELETE IMAGE
# ==================================================

@transaction.atomic
def delete_product_image(product_id, image_id):

    get_product(product_id, lock=True)

    image = get_product_image(
        product_id,
        image_id,
    )

    public_id = image.cloudinary_public_id

    image.delete()

    remaining = ProductImages.objects.filter(
        product_id=product_id
    )

    if not remaining.filter(is_primary=True).exists():

        next_image = remaining.order_by(
            "sort_order", "id"
        ).first()

        if next_image is not None:

            next_image.is_primary = True

            next_image.save(
                update_fields=["is_primary"]
            )

    enqueue_image_cleanup(public_id)


# ==================================================
# DELETE PRODUCT WITH IMAGE CLEANUP
# ==================================================

@transaction.atomic
def delete_product_with_images(product_id):

    product = get_product(product_id, lock=True)

    public_ids = list(
        ProductImages.objects.filter(
            product_id=product_id
        ).exclude(
            cloudinary_public_id__isnull=True
        ).values_list(
            "cloudinary_public_id",
            flat=True,
        )
    )

    product.delete()

    for public_id in public_ids:

        enqueue_image_cleanup(public_id)