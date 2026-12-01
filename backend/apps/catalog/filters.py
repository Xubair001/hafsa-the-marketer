import django_filters
from django.db.models import Q, QuerySet

from . import selectors
from .enums import VariantSize
from .models import Product


class ProductFilter(django_filters.FilterSet):
    """Storefront filters. All of them are shareable as URL query parameters."""

    category = django_filters.CharFilter(method="filter_category", label="Category slug")
    size = django_filters.MultipleChoiceFilter(
        field_name="variants__size", choices=VariantSize.choices, conjoined=False
    )
    min_price = django_filters.NumberFilter(method="filter_min_price")
    max_price = django_filters.NumberFilter(method="filter_max_price")
    fabric = django_filters.CharFilter(field_name="fabric", lookup_expr="iexact")
    featured = django_filters.BooleanFilter(field_name="is_featured")
    q = django_filters.CharFilter(method="filter_search", label="Search text")
    ordering = django_filters.OrderingFilter(
        fields=(
            ("created_at", "newest"),
            ("starting_price_minor", "price"),
        ),
    )

    class Meta:
        model = Product
        fields: list[str] = []

    def filter_category(self, queryset: QuerySet, name: str, value: str) -> QuerySet:
        return queryset.filter(
            category_id__in=selectors.get_category_with_descendant_ids(slug=value)
        )

    def filter_min_price(self, queryset: QuerySet, name: str, value) -> QuerySet:
        return queryset.filter(starting_price_minor__gte=value)

    def filter_max_price(self, queryset: QuerySet, name: str, value) -> QuerySet:
        return queryset.filter(starting_price_minor__lte=value)

    def filter_search(self, queryset: QuerySet, name: str, value: str) -> QuerySet:
        return queryset.filter(
            Q(name__icontains=value) | Q(code__icontains=value) | Q(description__icontains=value)
        )

    @property
    def qs(self) -> QuerySet:
        return super().qs.distinct()
