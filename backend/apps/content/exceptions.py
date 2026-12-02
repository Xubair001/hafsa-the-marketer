from apps.core.exceptions import NotFoundError


class MessageNotFoundError(NotFoundError):
    default_code = "message_not_found"
