from apps.core.exceptions import ConflictError, DomainError, NotFoundError


class ExchangeNotEligibleError(ConflictError):
    default_code = "exchange_not_eligible"


class ExchangeSizeUnavailableError(DomainError):
    default_code = "exchange_size_unavailable"


class ExchangeNotFoundError(NotFoundError):
    default_code = "exchange_not_found"


class InvalidExchangeChangeError(ConflictError):
    default_code = "invalid_exchange_change"
