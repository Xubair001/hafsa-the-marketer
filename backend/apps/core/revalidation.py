"""Ask the website to refresh cached pages after data changes."""

import json
import logging
import urllib.error
import urllib.request
from collections.abc import Iterable

from django.conf import settings
from django.db import transaction

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT_SECONDS = 3


def request_storefront_refresh(tags: Iterable[str]) -> None:
    """Queue a refresh of the given cache tags once the current transaction commits.

    Deliberately fire-and-forget: a refresh problem must never fail an order or a stock change.
    """
    tag_list = sorted(set(tags))
    if not tag_list or not settings.REVALIDATE_SECRET:
        return
    from .tasks import revalidate_storefront_tags

    transaction.on_commit(lambda: revalidate_storefront_tags.delay(tag_list))


def post_revalidation(tags: list[str]) -> bool:
    """Call the website's revalidate endpoint. Returns whether it accepted the request."""
    request = urllib.request.Request(  # noqa: S310  (URL comes from our own settings)
        f"{settings.FRONTEND_URL.rstrip('/')}/api/revalidate",
        data=json.dumps({"tags": tags}).encode(),
        headers={
            "Content-Type": "application/json",
            "x-revalidate-secret": settings.REVALIDATE_SECRET,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:  # noqa: S310
            return response.status == 200
    except (urllib.error.URLError, TimeoutError, OSError):
        logger.warning("Could not refresh storefront cache for tags %s", tags, exc_info=True)
        return False
