"""Writing the audit trail. Failures here must never break the change that was just made."""

import logging

from .models import AuditEntry

logger = logging.getLogger(__name__)

# Friendly wording for the admin routes; anything unlisted falls back to a readable guess.
ACTIONS = {
    ("POST", "product-list"): "Added a product",
    ("PATCH", "product-detail"): "Edited a product",
    ("DELETE", "product-detail"): "Deleted a product",
    ("POST", "product-bulk"): "Changed several products",
    ("POST", "product-duplicate"): "Duplicated a product",
    ("POST", "category-list"): "Added a category",
    ("PATCH", "category-detail"): "Edited a category",
    ("DELETE", "category-detail"): "Deleted a category",
    ("PATCH", "order-status"): "Changed an order's status",
    ("PATCH", "order-details"): "Corrected an order's delivery details",
    ("POST", "team-list"): "Added a team member",
    ("PATCH", "team-detail"): "Changed a team member's role or access",
    ("POST", "banner-list"): "Added a home banner",
    ("PATCH", "banner-detail"): "Edited a home banner",
    ("DELETE", "banner-detail"): "Removed a home banner",
    ("PUT", "site-page-detail"): "Rewrote an information page",
    ("PATCH", "review-detail"): "Hid or showed a customer review",
    ("DELETE", "site-page-detail"): "Restored an information page to its original wording",
}


def describe(*, method: str, url_name: str, note: str = "") -> str:
    if note:
        return note
    if (method, url_name) in ACTIONS:
        return ACTIONS[(method, url_name)]
    verb = {"POST": "Added", "PUT": "Changed", "PATCH": "Changed", "DELETE": "Removed"}[method]
    return f"{verb}: {url_name.replace('-', ' ') or 'something'}"


def record(
    *, actor, method: str, path: str, url_name: str, object_id: str = "", note: str = ""
) -> None:
    try:
        AuditEntry.objects.create(
            actor=actor,
            actor_email=actor.email,
            summary=describe(method=method, url_name=url_name, note=note)[:255],
            method=method,
            path=path[:255],
            object_id=str(object_id)[:40],
        )
    except Exception:  # noqa: BLE001 - the audit trail must never break the real work
        logger.exception("Could not write an audit entry")


def annotate(request, text: str) -> None:
    """Let a view describe what it just did in plain words, for the audit trail."""
    underlying = getattr(request, "_request", request)
    underlying.audit_note = text
