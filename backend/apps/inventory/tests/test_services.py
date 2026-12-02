import threading
from datetime import timedelta

import pytest
from django.db import connection
from django.utils import timezone

from apps.catalog.tests.factories import make_category, make_product, make_variant
from apps.inventory import selectors, services
from apps.inventory.enums import MovementReason, ReservationStatus
from apps.inventory.exceptions import (
    InsufficientStockError,
    ReservationNotActiveError,
)
from apps.inventory.models import StockLevel, StockMovement, StockReservation

from .factories import make_location, stock_up


@pytest.fixture
def variant(db):
    return make_variant(product=make_product(category=make_category()))


@pytest.fixture
def location(db):
    return make_location()


pytestmark = pytest.mark.django_db


def test_receiving_stock_increases_on_hand_and_logs_movement(variant, location):
    level = stock_up(variant=variant, location=location, quantity=10)

    assert level.quantity_on_hand == 10
    movement = StockMovement.objects.get()
    assert (movement.quantity_change, movement.reason) == (10, MovementReason.RECEIVED)


def test_reserving_reduces_available_but_not_on_hand(variant, location):
    stock_up(variant=variant, location=location, quantity=5)

    services.reserve_stock(variant_id=variant.pk, quantity=2, reference="cart-1")

    level = StockLevel.objects.get()
    assert (level.quantity_on_hand, level.quantity_reserved, level.quantity_available) == (5, 2, 3)
    assert selectors.get_available_quantities(variant_ids=[variant.pk]) == {variant.pk: 3}


def test_cannot_reserve_more_than_available(variant, location):
    stock_up(variant=variant, location=location, quantity=2)

    with pytest.raises(InsufficientStockError):
        services.reserve_stock(variant_id=variant.pk, quantity=3, reference="cart-1")

    assert StockLevel.objects.get().quantity_reserved == 0


def test_reserved_units_cannot_be_reserved_twice(variant, location):
    stock_up(variant=variant, location=location, quantity=1)
    services.reserve_stock(variant_id=variant.pk, quantity=1, reference="cart-1")

    with pytest.raises(InsufficientStockError):
        services.reserve_stock(variant_id=variant.pk, quantity=1, reference="cart-2")


def test_releasing_a_reservation_returns_units(variant, location):
    stock_up(variant=variant, location=location, quantity=3)
    reservation = services.reserve_stock(variant_id=variant.pk, quantity=2, reference="cart-1")

    services.release_reservation(reservation_id=reservation.pk)

    level = StockLevel.objects.get()
    assert (level.quantity_on_hand, level.quantity_reserved) == (3, 0)


def test_committing_a_reservation_completes_the_sale(variant, location):
    stock_up(variant=variant, location=location, quantity=3)
    reservation = services.reserve_stock(variant_id=variant.pk, quantity=2, reference="ORD-7")

    services.commit_reservation(reservation_id=reservation.pk)

    level = StockLevel.objects.get()
    assert (level.quantity_on_hand, level.quantity_reserved) == (1, 0)
    sale = StockMovement.objects.get(reason=MovementReason.SALE)
    assert (sale.quantity_change, sale.reference) == (-2, "ORD-7")


def test_a_reservation_can_only_be_finished_once(variant, location):
    stock_up(variant=variant, location=location, quantity=3)
    reservation = services.reserve_stock(variant_id=variant.pk, quantity=1, reference="cart-1")
    services.commit_reservation(reservation_id=reservation.pk)

    with pytest.raises(ReservationNotActiveError):
        services.release_reservation(reservation_id=reservation.pk)


def test_expired_reservations_are_released(variant, location):
    stock_up(variant=variant, location=location, quantity=3)
    stale = services.reserve_stock(variant_id=variant.pk, quantity=2, reference="old")
    fresh = services.reserve_stock(variant_id=variant.pk, quantity=1, reference="new")
    StockReservation.objects.filter(pk=stale.pk).update(
        expires_at=timezone.now() - timedelta(minutes=1)
    )

    released = services.release_expired_reservations()

    assert released == 1
    assert StockReservation.objects.get(pk=stale.pk).status == ReservationStatus.RELEASED
    assert StockReservation.objects.get(pk=fresh.pk).status == ReservationStatus.ACTIVE
    assert StockLevel.objects.get().quantity_reserved == 1


def test_cannot_remove_stock_that_is_reserved(variant, location):
    stock_up(variant=variant, location=location, quantity=2)
    services.reserve_stock(variant_id=variant.pk, quantity=2, reference="cart-1")

    with pytest.raises(InsufficientStockError):
        services.remove_stock(variant_id=variant.pk, location=location, quantity=1)


def test_low_stock_levels_are_reported(variant, location):
    stock_up(variant=variant, location=location, quantity=2)

    assert selectors.list_low_stock_levels().count() == 1


@pytest.mark.django_db(transaction=True)
def test_concurrent_shoppers_never_oversell_the_last_units():
    """Eight shoppers race for 3 units: exactly 3 win, nobody gets a phantom unit."""
    variant = make_variant(product=make_product(category=make_category()))
    location = make_location()
    stock_up(variant=variant, location=location, quantity=3)

    outcomes: list[str] = []
    barrier = threading.Barrier(8)

    def shopper(number: int) -> None:
        try:
            barrier.wait()
            services.reserve_stock(variant_id=variant.pk, quantity=1, reference=f"cart-{number}")
            outcomes.append("won")
        except InsufficientStockError:
            outcomes.append("sold_out")
        finally:
            connection.close()

    threads = [threading.Thread(target=shopper, args=(n,)) for n in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert outcomes.count("won") == 3
    assert outcomes.count("sold_out") == 5
    level = StockLevel.objects.get()
    assert (level.quantity_on_hand, level.quantity_reserved) == (3, 3)
