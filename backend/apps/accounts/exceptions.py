from rest_framework import status

from apps.core.exceptions import ConflictError, DomainError


class EmailAlreadyRegisteredError(ConflictError):
    default_code = "email_already_registered"


class InvalidCredentialsError(DomainError):
    default_code = "invalid_credentials"


class TeamChangeNotAllowedError(DomainError):
    default_code = "team_change_not_allowed"


class TooManyLoginAttemptsError(DomainError):
    default_code = "too_many_attempts"
    http_status = status.HTTP_429_TOO_MANY_REQUESTS


class InvalidResetLinkError(DomainError):
    default_code = "invalid_reset_link"
