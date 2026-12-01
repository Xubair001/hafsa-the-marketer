from apps.core.exceptions import ConflictError, NotFoundError, api_exception_handler


def test_domain_error_is_rendered_in_standard_shape():
    response = api_exception_handler(NotFoundError("Product not found."), {})

    assert response.status_code == 404
    assert response.data == {
        "error": {"code": "not_found", "message": "Product not found.", "details": None}
    }


def test_conflict_error_uses_409():
    response = api_exception_handler(ConflictError("Out of stock.", code="out_of_stock"), {})

    assert response.status_code == 409
    assert response.data["error"]["code"] == "out_of_stock"
