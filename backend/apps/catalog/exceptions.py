from apps.core.exceptions import ConflictError, DomainError, NotFoundError


class DuplicateValueError(ConflictError):
    default_code = "duplicate_value"


class CatalogItemNotFoundError(NotFoundError):
    default_code = "not_found"


class InvalidCatalogDataError(DomainError):
    default_code = "invalid_catalog_data"


class CategoryNotEmptyError(ConflictError):
    default_code = "category_not_empty"
