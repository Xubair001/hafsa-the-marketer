"""Domain error types and the API exception handler (one consistent error shape)."""

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler


class DomainError(Exception):
    """Base class for expected business-rule failures raised by services."""

    default_code = "domain_error"
    http_status = status.HTTP_400_BAD_REQUEST

    def __init__(self, message: str, *, code: str | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.code = code or self.default_code


class NotFoundError(DomainError):
    default_code = "not_found"
    http_status = status.HTTP_404_NOT_FOUND


class ConflictError(DomainError):
    default_code = "conflict"
    http_status = status.HTTP_409_CONFLICT


def api_exception_handler(exc: Exception, context: dict) -> Response | None:
    """Return every error as {"error": {"code", "message", "details"}}."""
    if isinstance(exc, DomainError):
        return Response(
            {"error": {"code": exc.code, "message": exc.message, "details": None}},
            status=exc.http_status,
        )

    response = exception_handler(exc, context)
    if response is None:
        return None

    details = response.data
    message = details.get("detail") if isinstance(details, dict) else None
    response.data = {
        "error": {
            "code": getattr(exc, "default_code", "error"),
            "message": str(message) if message else "Request failed.",
            "details": None if message else details,
        }
    }
    return response
