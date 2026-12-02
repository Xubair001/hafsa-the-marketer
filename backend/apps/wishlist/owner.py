from dataclasses import dataclass


@dataclass(frozen=True)
class WishlistOwner:
    """Whose wishlist: a signed-in customer or a guest's browser session. Exactly one is set."""

    user: object | None = None
    session_key: str | None = None

    def filter_kwargs(self) -> dict:
        return {"user": self.user} if self.user is not None else {"session_key": self.session_key}
