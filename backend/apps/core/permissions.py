from rest_framework.permissions import BasePermission
from rest_framework.request import Request


class IsStaffUser(BasePermission):
    """Only signed-in staff members (shop owner, managers) may use the admin API."""

    message = "You do not have access to the admin area."

    def has_permission(self, request: Request, view) -> bool:
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff)
