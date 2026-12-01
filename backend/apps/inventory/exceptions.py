from apps.core.exceptions import ConflictError, NotFoundError


class InsufficientStockError(ConflictError):
    default_code = "insufficient_stock"


class ReservationNotFoundError(NotFoundError):
    default_code = "reservation_not_found"


class ReservationNotActiveError(ConflictError):
    default_code = "reservation_not_active"
