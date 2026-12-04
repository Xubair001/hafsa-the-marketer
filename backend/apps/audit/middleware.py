"""Records every successful change made through the admin API, without touching each view."""

from . import services

CHANGING = {"POST", "PUT", "PATCH", "DELETE"}


class AdminAuditMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if (
            request.method in CHANGING
            and request.path.startswith("/api/v1/admin/")
            and response.status_code < 400
        ):
            user = getattr(request, "user", None)
            match = getattr(request, "resolver_match", None)
            if user is not None and user.is_authenticated and user.is_staff and match:
                kwargs = match.kwargs
                services.record(
                    actor=user,
                    method=request.method,
                    path=request.path,
                    url_name=match.url_name or "",
                    object_id=next(iter(kwargs.values()), "") if kwargs else "",
                    note=getattr(request, "audit_note", ""),
                )
        return response
