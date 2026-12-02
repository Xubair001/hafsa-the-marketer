"""Keep the website's cached pages fresh no matter HOW catalog data is changed.

Edits made through the staff dashboard, the Django admin screens, a script or a data import all
end up here, so none of them can leave the shop showing stale products or categories.
"""

from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from apps.core.revalidation import request_storefront_refresh

from .models import Category, Product, ProductImage, ProductVariant


def _refresh_product(product: Product) -> None:
    request_storefront_refresh([f"product:{product.slug}", "products"])


@receiver([post_save, post_delete], sender=Product)
def refresh_after_product_change(sender, instance: Product, **kwargs) -> None:
    _refresh_product(instance)


@receiver([post_save, post_delete], sender=ProductVariant)
def refresh_after_variant_change(sender, instance: ProductVariant, **kwargs) -> None:
    _refresh_product(instance.product)


@receiver([post_save, post_delete], sender=ProductImage)
def refresh_after_image_change(sender, instance: ProductImage, **kwargs) -> None:
    _refresh_product(instance.product)


@receiver([post_save, post_delete], sender=Category)
def refresh_after_category_change(sender, instance: Category, **kwargs) -> None:
    request_storefront_refresh(["categories", "products"])
