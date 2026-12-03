from django.db import models


class ExchangeStatus(models.TextChoices):
    REQUESTED = "requested", "Requested"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Declined"
    COMPLETED = "completed", "Completed"


class ExchangeReason(models.TextChoices):
    TOO_SMALL = "too_small", "Too small"
    TOO_LARGE = "too_large", "Too large"
    FAULTY = "faulty", "Faulty or damaged"
    OTHER = "other", "Other"


# Requests in these states still occupy the item: it cannot be exchanged twice at once.
OPEN_STATUSES = (ExchangeStatus.REQUESTED, ExchangeStatus.APPROVED)
