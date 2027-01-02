import logging

from io import BytesIO

from django.conf import settings

from PIL import Image, ImageOps, UnidentifiedImageError

import cloudinary
import cloudinary.uploader


logger = logging.getLogger(__name__)

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


class ImageValidationError(Exception):
    pass


class ImageStorageError(Exception):
    pass


# ==================================================
# IMAGE VALIDATION AND OPTIMIZATION
# ==================================================

def prepare_image(uploaded_file):

    if uploaded_file is None:
        raise ImageValidationError("Image is required.")

    if uploaded_file.size <= 0:
        raise ImageValidationError("Image file is empty.")

    if uploaded_file.size > settings.IMAGE_UPLOAD_MAX_BYTES:
        raise ImageValidationError(
            "Image exceeds the maximum allowed file size."
        )

    try:

        uploaded_file.seek(0)

        with Image.open(uploaded_file) as source:

            if source.format not in ALLOWED_FORMATS:
                raise ImageValidationError(
                    "Only JPEG, PNG and WebP images are allowed."
                )

            if (
                source.width * source.height
                > settings.IMAGE_UPLOAD_MAX_PIXELS
            ):
                raise ImageValidationError(
                    "Image dimensions are too large."
                )

            if getattr(source, "is_animated", False):
                raise ImageValidationError(
                    "Animated images are not allowed."
                )

            source.load()

            image = ImageOps.exif_transpose(source)

            has_transparency = (
                image.mode in ("RGBA", "LA")
                or "transparency" in image.info
            )

            image = image.convert(
                "RGBA" if has_transparency else "RGB"
            )

            image.thumbnail(
                (
                    settings.IMAGE_OUTPUT_MAX_SIDE,
                    settings.IMAGE_OUTPUT_MAX_SIDE,
                ),
                Image.Resampling.LANCZOS,
            )

            output = BytesIO()

            image.save(
                output,
                format="WEBP",
                quality=settings.IMAGE_OUTPUT_QUALITY,
                method=4,
            )

            output.seek(0)

            output.name = "image.webp"

            return output

    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        OSError,
        ValueError,
    ) as exc:

        raise ImageValidationError(
            "Invalid or corrupted image."
        ) from exc


# ==================================================
# CLOUDINARY CONFIGURATION
# ==================================================

def configure_cloudinary():

    config = cloudinary.config(secure=True)

    if not all([
        config.cloud_name,
        config.api_key,
        config.api_secret,
    ]):
        raise ImageStorageError(
            "Image storage is not configured."
        )

    return config


# ==================================================
# IMAGE UPLOAD
# ==================================================

def upload_image(prepared_image, public_id):

    configure_cloudinary()

    try:

        prepared_image.seek(0)

        result = cloudinary.uploader.upload(
            prepared_image,
            public_id=public_id,
            resource_type="image",
            type="upload",
            overwrite=False,
            timeout=30,
        )

        image_url = result.get("secure_url")

        returned_public_id = result.get("public_id")

        if (
            not image_url
            or not image_url.startswith("https://")
            or returned_public_id != public_id
        ):
            raise ImageStorageError(
                "Invalid response from image storage."
            )

        return {
            "image_url": image_url,
            "public_id": returned_public_id,
        }

    except ImageStorageError:
        raise

    except Exception as exc:

        logger.warning(
            "Cloudinary image upload failed: %s",
            type(exc).__name__,
        )

        raise ImageStorageError(
            "Unable to upload image."
        ) from exc


# ==================================================
# IMAGE DELETION
# ==================================================

def delete_image(public_id):

    if not public_id:
        return False

    configure_cloudinary()

    try:

        result = cloudinary.uploader.destroy(
            public_id,
            resource_type="image",
            type="upload",
            invalidate=True,
            timeout=30,
        )

        if result.get("result") not in ("ok", "not found"):
            raise ImageStorageError(
                "Unable to delete image."
            )

        return True

    except ImageStorageError:
        raise

    except Exception as exc:

        logger.warning(
            "Cloudinary image deletion failed: %s",
            type(exc).__name__,
        )

        raise ImageStorageError(
            "Unable to delete image."
        ) from exc