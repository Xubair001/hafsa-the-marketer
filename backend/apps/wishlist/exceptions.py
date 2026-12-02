from apps.core.exceptions import ConflictError, NotFoundError


class ProductNotAvailableError(NotFoundError):
    default_code = "product_not_available"


class WishlistFullError(ConflictError):
    default_code = "wishlist_full"
