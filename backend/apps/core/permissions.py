from rest_framework.exceptions import NotAuthenticated
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.request import Request


class IsStaffUser(BasePermission):
    """Only signed-in staff members (shop owner, managers) may use the admin API."""

    message = "You do not have access to the admin area."

    def has_permission(self, request: Request, view) -> bool:
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff)


class IsSignedIn(IsAuthenticated):
    """Shopping needs an account: the bag and checkout are for signed-in customers only."""

    message = "Please sign in or create an account to continue."

    def has_permission(self, request: Request, view) -> bool:
        if not super().has_permission(request, view):
            raise NotAuthenticated(self.message)
        return True
