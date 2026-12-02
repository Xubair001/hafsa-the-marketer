from apps.core.exceptions import ConflictError, DomainError


class EmailAlreadyRegisteredError(ConflictError):
    default_code = "email_already_registered"


class InvalidCredentialsError(DomainError):
    default_code = "invalid_credentials"
