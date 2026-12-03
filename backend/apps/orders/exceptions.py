from apps.core.exceptions import ConflictError, DomainError, NotFoundError


class EmptyCartError(DomainError):
    default_code = "empty_cart"


class OrderStockError(ConflictError):
    default_code = "insufficient_stock"


class PaymentMethodNotAllowedError(DomainError):
    default_code = "payment_method_not_allowed"


class OrderNotFoundError(NotFoundError):
    default_code = "order_not_found"


class InvalidStatusChangeError(ConflictError):
    default_code = "invalid_status_change"


class TrackingNotAllowedError(ConflictError):
    default_code = "tracking_not_allowed"


class OrderNotEditableError(ConflictError):
    default_code = "order_not_editable"
