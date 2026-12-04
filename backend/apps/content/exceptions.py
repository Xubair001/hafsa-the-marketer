from apps.core.exceptions import DomainError, NotFoundError


class MessageNotFoundError(NotFoundError):
    default_code = "message_not_found"


class InvalidRedirectError(DomainError):
    default_code = "invalid_redirect"
