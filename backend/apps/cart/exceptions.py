from apps.core.exceptions import ConflictError, NotFoundError


class VariantUnavailableError(NotFoundError):
    default_code = "variant_unavailable"


class CartItemNotFoundError(NotFoundError):
    default_code = "cart_item_not_found"


class QuantityLimitError(ConflictError):
    default_code = "quantity_limit"


class NotEnoughStockError(ConflictError):
    default_code = "insufficient_stock"
