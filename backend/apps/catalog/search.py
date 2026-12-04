"""Shop search that forgives spelling: synonyms first, then near-misses.

Every word the shopper types must match somewhere (name, code, description, fabric or category),
counting any of its synonyms. If that finds nothing, the words are matched by similarity instead,
so "lehnga" finds "Lehenga" and "froks" finds "Frock".
"""

from django.contrib.postgres.search import TrigramWordSimilarity
from django.db.models import Q, QuerySet

# Words shoppers use interchangeably. Keep every spelling in lowercase.
SYNONYM_GROUPS: list[set[str]] = [
    {"lehnga", "lehenga", "lengha", "lehngha", "lahenga"},
    {"kurta", "kurti", "kurtas", "kurtis"},
    {"frock", "frocks", "gown", "maxi"},
    {"shalwar", "salwar", "shalwar kameez", "shalwar-kameez"},
    {"dupatta", "chunni", "chunri", "stole"},
    {"unstitched", "unstiched", "un-stitched", "un stitched", "fabric", "suit", "suits"},
    {"pret", "ready to wear", "ready-to-wear", "rtw", "stitched"},
    {"bridal", "wedding", "bride", "walima"},
    {"luxury", "luxe", "festive", "formal"},
    {"kids", "children", "girls", "child"},
]

MAX_SEARCH_TERMS = 8
MIN_SIMILARITY = 0.45  # 0 to 1; lower forgives more spelling mistakes, but lets in more noise
SEARCH_FIELDS = ("name", "code", "description", "fabric", "category__name")


def expand_term(term: str) -> set[str]:
    """The word itself plus every synonym of it."""
    lowered = term.lower()
    expanded = {lowered}
    for group in SYNONYM_GROUPS:
        if lowered in group:
            expanded |= group
    return expanded


def _contains_any(words: set[str]) -> Q:
    query = Q()
    for word in words:
        for field in SEARCH_FIELDS:
            query |= Q(**{f"{field}__icontains": word})
    return query


def _strict(queryset: QuerySet, terms: list[str]) -> QuerySet:
    for term in terms:
        queryset = queryset.filter(_contains_any(expand_term(term)))
    return queryset


def _similar(queryset: QuerySet, terms: list[str]) -> QuerySet:
    for term in terms:
        queryset = queryset.annotate(
            name_sim=TrigramWordSimilarity(term, "name"),
            fabric_sim=TrigramWordSimilarity(term, "fabric"),
            category_sim=TrigramWordSimilarity(term, "category__name"),
        ).filter(
            _contains_any(expand_term(term))
            | Q(name_sim__gte=MIN_SIMILARITY)
            | Q(fabric_sim__gte=MIN_SIMILARITY)
            | Q(category_sim__gte=MIN_SIMILARITY)
        )
    return queryset


def search_products(queryset: QuerySet, text: str) -> QuerySet:
    terms = text.split()[:MAX_SEARCH_TERMS]
    if not terms:
        return queryset
    exact = _strict(queryset, terms)
    if exact.exists():
        return exact
    return _similar(queryset, terms)


def suggest_terms(text: str) -> list[str]:
    """For tests and tools: what a typed word is also searched as."""
    return sorted(expand_term(text))
