from rest_framework.exceptions import NotAuthenticated
from rest_framework.permissions import SAFE_METHODS, BasePermission, IsAuthenticated
from rest_framework.request import Request


class IsStaffUser(BasePermission):
    """Only signed-in team members may use the admin API, and only for what their role allows.

    Views may set `min_role` (needed for any request) and `min_write_role` (needed for requests
    that change data). The default is any team member, so a view must opt in to being stricter.
    """

    message = "You do not have access to the admin area."
    role_message = "Your role does not allow this. Ask the owner if you need it."

    def has_permission(self, request: Request, view) -> bool:
        user = request.user
        if not (user and user.is_authenticated and user.is_active and user.is_staff):
            return False
        needed = getattr(view, "min_role", "staff")
        if request.method not in SAFE_METHODS:
            needed = getattr(view, "min_write_role", needed)
        if user.has_role(needed):
            return True
        self.message = self.role_message
        return False


class IsSignedIn(IsAuthenticated):
    """Shopping needs an account: the bag and checkout are for signed-in customers only."""

    message = "Please sign in or create an account to continue."

    def has_permission(self, request: Request, view) -> bool:
        if not super().has_permission(request, view):
            raise NotAuthenticated(self.message)
        return True
