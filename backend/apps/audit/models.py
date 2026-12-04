from django.conf import settings
from django.db import models


class AuditEntry(models.Model):
    """One change a team member made in the admin area: who, what and when. Never edited."""

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+"
    )
    actor_email = models.EmailField()  # kept even if the account is later removed
    summary = models.CharField(max_length=255)
    method = models.CharField(max_length=7)
    path = models.CharField(max_length=255)
    object_id = models.CharField(max_length=40, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name_plural = "audit entries"

    def __str__(self) -> str:
        return f"{self.actor_email}: {self.summary}"
