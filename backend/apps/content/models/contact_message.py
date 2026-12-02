from django.conf import settings
from django.db import models

from apps.accounts.models.user import phone_number_validator
from apps.core.models import TimeStampedModel


class ContactMessage(TimeStampedModel):
    """A question or request sent through the website's contact form."""

    name = models.CharField(max_length=100)
    email = models.EmailField()
    phone_number = models.CharField(max_length=16, blank=True, validators=[phone_number_validator])
    message = models.TextField(max_length=2000)
    is_resolved = models.BooleanField(default=False, db_index=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["is_resolved", "-created_at", "-id"]  # open messages first, newest first

    def __str__(self) -> str:
        return f"{self.name}: {self.message[:40]}"
