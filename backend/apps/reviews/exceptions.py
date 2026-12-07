from rest_framework import status

from apps.core.exceptions import ConflictError, DomainError


class PurchaseRequiredError(DomainError):
    default_code = "purchase_required"
    http_status = status.HTTP_403_FORBIDDEN


class AlreadyReviewedError(ConflictError):
    default_code = "already_reviewed"
