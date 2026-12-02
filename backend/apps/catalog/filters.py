import django_filters
from django.db.models import Case, IntegerField, Q, QuerySet, Value, When

from apps.inventory import selectors as inventory_selectors

from . import selectors
from .enums import VariantSize
from .models import Product

MAX_SEARCH_TERMS = 8


class ProductFilter(django_filters.FilterSet):
    """Storefront filters. All of them are shareable as URL query parameters."""

    category = django_filters.CharFilter(method="filter_category", label="Category slug")
    # Size and in-stock are applied together in filter_queryset, so "size L and in stock"
    # means that size L itself is in stock, not "has an L, and has something in stock".
    size = django_filters.MultipleChoiceFilter(choices=VariantSize.choices, method="keep_as_is")
    in_stock = django_filters.BooleanFilter(method="keep_as_is")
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

    def keep_as_is(self, queryset: QuerySet, name: str, value) -> QuerySet:
        return queryset

    def filter_category(self, queryset: QuerySet, name: str, value: str) -> QuerySet:
        return queryset.filter(
            category_id__in=selectors.get_category_with_descendant_ids(slug=value)
        )

    def filter_min_price(self, queryset: QuerySet, name: str, value) -> QuerySet:
        return queryset.filter(starting_price_minor__gte=value)

    def filter_max_price(self, queryset: QuerySet, name: str, value) -> QuerySet:
        return queryset.filter(starting_price_minor__lte=value)

    def filter_search(self, queryset: QuerySet, name: str, value: str) -> QuerySet:
        """Every word must match somewhere: name, code, description, fabric or category."""
        for term in value.split()[:MAX_SEARCH_TERMS]:
            queryset = queryset.filter(
                Q(name__icontains=term)
                | Q(code__icontains=term)
                | Q(description__icontains=term)
                | Q(fabric__icontains=term)
                | Q(category__name__icontains=term)
            )
        return queryset

    def filter_queryset(self, queryset: QuerySet) -> QuerySet:
        queryset = super().filter_queryset(queryset)
        data = self.form.cleaned_data

        sizes = data.get("size") or []
        if sizes or data.get("in_stock"):
            # One filter() call, so every condition must hold for the same variant.
            conditions = Q(variants__is_active=True)
            if sizes:
                conditions &= Q(variants__size__in=sizes)
            if data.get("in_stock"):
                conditions &= Q(variants__id__in=inventory_selectors.list_in_stock_variant_ids())
            queryset = queryset.filter(conditions)

        search = (data.get("q") or "").strip()
        if search and not data.get("ordering"):
            # No sort chosen: show products whose name or code contains the whole phrase first.
            queryset = queryset.annotate(
                search_rank=Case(
                    When(Q(name__icontains=search) | Q(code__icontains=search), then=Value(0)),
                    default=Value(1),
                    output_field=IntegerField(),
                )
            ).order_by("search_rank", "-created_at", "-id")
        return queryset

    @property
    def qs(self) -> QuerySet:
        return super().qs.distinct()
