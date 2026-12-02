import pytest
from django.db import IntegrityError, transaction

from apps.catalog.enums import VariantSize

from .factories import make_category, make_product, make_variant

pytestmark = pytest.mark.django_db


def test_variant_size_is_unique_per_product():
    product = make_product(category=make_category())
    make_variant(product=product, size=VariantSize.M)

    with pytest.raises(IntegrityError), transaction.atomic():
        make_variant(product=product, size=VariantSize.M, sku="OTHER-SKU")


def test_compare_at_price_must_be_higher_than_price():
    product = make_product(category=make_category())

    with pytest.raises(IntegrityError), transaction.atomic():
        make_variant(product=product, price_minor=5_000_00, compare_at_price_minor=4_000_00)


def test_category_cannot_be_its_own_parent():
    category = make_category()
    category.parent = category

    with pytest.raises(IntegrityError), transaction.atomic():
        category.save()


def test_soft_deleted_product_is_hidden_from_default_manager():
    from apps.catalog.models import Product

    product = make_product(category=make_category())

    product.soft_delete()

    assert not Product.objects.filter(pk=product.pk).exists()
    assert Product.all_objects.filter(pk=product.pk).exists()
