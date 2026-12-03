"""Plain, readable restock email."""

from django.conf import settings
from django.core.mail import send_mail

from apps.catalog.models import ProductVariant


def send_back_in_stock(*, email: str, variant: ProductVariant) -> None:
    product = variant.product
    send_mail(
        subject=f"{product.name} is back in stock",
        message="\n".join(
            [
                "Good news!",
                "",
                f"{product.name} ({product.code}) in size {variant.size} is available again.",
                f"{settings.FRONTEND_URL}/products/{product.slug}",
                "",
                "Pieces sell quickly, so we suggest ordering soon.",
                "",
                settings.SITE_NAME,
            ]
        ),
        from_email=None,
        recipient_list=[email],
    )
