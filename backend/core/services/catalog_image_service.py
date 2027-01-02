from uuid import uuid4

from django.db import transaction

from rest_framework.exceptions import NotFound, ValidationError

from core.models import Categories, Brands

from core.services.cloudinary_service import (
    prepare_image,
    configure_cloudinary,
    upload_image,
    ImageValidationError,
    ImageStorageError,
)

from core.services.product_image_service import (
    ImageStorageUnavailable,
    cleanup_failed_uploads,
)

from core.services.media_cleanup_service import (
    enqueue_image_cleanup,
)


ASSET_CONFIG = {
    "category": (Categories, "image_url", "categories"),
    "brand": (Brands, "logo_url", "brands"),
}


def get_catalog_object(asset_type, object_id, lock=False):

    model, _, _ = ASSET_CONFIG[asset_type]

    queryset = model.objects.all()

    if lock:
        queryset = queryset.select_for_update()

    obj = queryset.filter(pk=object_id).first()

    if obj is None:
        raise NotFound(f"{asset_type.title()} not found.")

    return obj


def replace_catalog_image(
    asset_type,
    object_id,
    uploaded_file,
):

    get_catalog_object(asset_type, object_id)

    _, url_field, folder = ASSET_CONFIG[asset_type]

    pending_ids = []

    try:

        try:

            with prepare_image(uploaded_file) as prepared:

                configure_cloudinary()

                public_id = (
                    f"indsupply/{folder}/{object_id}/{uuid4().hex}"
                )

                pending_ids.append(public_id)

                asset = upload_image(
                    prepared,
                    public_id,
                )

        except ImageValidationError as exc:

            raise ValidationError({
                "image": str(exc)
            }) from exc

        except ImageStorageError as exc:

            raise ImageStorageUnavailable() from exc

        with transaction.atomic():

            obj = get_catalog_object(
                asset_type,
                object_id,
                lock=True,
            )

            old_public_id = obj.cloudinary_public_id

            setattr(
                obj,
                url_field,
                asset["image_url"],
            )

            obj.cloudinary_public_id = asset["public_id"]

            obj.save(update_fields=[
                url_field,
                "cloudinary_public_id",
            ])

            enqueue_image_cleanup(old_public_id)

        return obj

    except Exception:

        cleanup_failed_uploads(pending_ids)

        raise


@transaction.atomic
def delete_catalog_image(asset_type, object_id):

    obj = get_catalog_object(
        asset_type,
        object_id,
        lock=True,
    )

    _, url_field, _ = ASSET_CONFIG[asset_type]

    public_id = obj.cloudinary_public_id

    setattr(obj, url_field, None)

    obj.cloudinary_public_id = None

    obj.save(update_fields=[
        url_field,
        "cloudinary_public_id",
    ])

    enqueue_image_cleanup(public_id)


@transaction.atomic
def delete_catalog_object(asset_type, object_id):

    obj = get_catalog_object(
        asset_type,
        object_id,
        lock=True,
    )

    public_id = obj.cloudinary_public_id

    obj.delete()

    enqueue_image_cleanup(public_id)