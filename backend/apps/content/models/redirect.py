from django.db import models

from apps.core.models import TimeStampedModel


class Redirect(TimeStampedModel):
    """Sends an old web address to a new one so shared links and search results keep working."""

    from_path = models.CharField(max_length=300, unique=True)
    to_path = models.CharField(max_length=300)
    is_permanent = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.from_path} -> {self.to_path}"
