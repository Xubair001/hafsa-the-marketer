"""Small formatting helpers shared by the apps."""


def format_rupees(amount_minor: int) -> str:
    """Paisa as customers read prices, for example 1_250_000 -> "Rs.12,500"."""
    return f"Rs.{amount_minor // 100:,}"
