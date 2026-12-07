from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail

from .models import User


@shared_task
def send_password_reset_email(user_id: int, uid: str, token: str) -> None:
    """Email a one-time link for choosing a new password."""
    user = User.objects.filter(pk=user_id, is_active=True).first()
    if user is None:
        return
    link = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?uid={uid}&token={token}"
    send_mail(
        subject="Reset your password",
        message="\n".join(
            [
                f"Hello {user.full_name or 'there'},",
                "",
                "Use the link below to choose a new password. It works once and expires soon.",
                link,
                "",
                "If you did not ask for this, ignore this email: your password is unchanged.",
            ]
        ),
        from_email=None,
        recipient_list=[user.email],
    )
