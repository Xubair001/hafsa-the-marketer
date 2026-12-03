from apps.core.exceptions import ConflictError, NotFoundError


class VariantNotFoundError(NotFoundError):
    default_code = "variant_not_found"


class AlreadyInStockError(ConflictError):
    default_code = "already_in_stock"
