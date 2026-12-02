"""Turns an uploaded photo into a safe, web-sized image."""

import io

from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError

from apps.core.exceptions import DomainError

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_LONG_EDGE_PX = 2000
MIN_SHORT_EDGE_PX = 400
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
Image.MAX_IMAGE_PIXELS = 60_000_000  # refuse decompression bombs


class InvalidImageError(DomainError):
    default_code = "invalid_image"


def process_uploaded_image(*, uploaded_file) -> ContentFile:
    """Validate by actually decoding the file (never trust the name or content type), fix its
    orientation, strip camera metadata, shrink it to web size and save it as WebP."""
    if uploaded_file.size > MAX_UPLOAD_BYTES:
        raise InvalidImageError("That photo is too large. Please upload one under 10 MB.")
    try:
        image = Image.open(uploaded_file)
        image.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as error:
        raise InvalidImageError("That file is not a valid image.") from error
    if image.format not in ALLOWED_FORMATS:
        raise InvalidImageError("Please upload a JPEG, PNG or WebP photo.")

    image = ImageOps.exif_transpose(image)  # rotate as the camera intended, then drop metadata
    if min(image.size) < MIN_SHORT_EDGE_PX:
        raise InvalidImageError(
            "That photo is too small. "
            f"The shorter side must be at least {MIN_SHORT_EDGE_PX} pixels."
        )
    image = image.convert("RGB")
    image.thumbnail((MAX_LONG_EDGE_PX, MAX_LONG_EDGE_PX), Image.Resampling.LANCZOS)

    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=85, method=4)
    return ContentFile(buffer.getvalue())
