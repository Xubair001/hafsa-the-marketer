import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.audit.models import AuditEntry
from apps.catalog.tests.factories import make_category

pytestmark = pytest.mark.django_db
PASSWORD = "Str0ng-Passw0rd!"


def client_for(role: str | None, email: str | None = None) -> APIClient:
    user = make_user(
        email=email or f"{role or 'customer'}@example.com",
        is_staff=role is not None,
        staff_role=role or "",
    )
    client = APIClient()
    client.force_authenticate(user)
    client.user = user
    return client


def test_staff_can_look_at_the_catalogue_but_not_change_it():
    category = make_category()
    staff = client_for("staff")

    assert staff.get(reverse("api_v1:admin:category-list")).status_code == 200
    refused = staff.patch(
        reverse("api_v1:admin:category-detail", args=[category.pk]), {"name": "Nope"}, format="json"
    )
    assert refused.status_code == 403
    assert "role" in refused.json()["error"]["message"].lower()


def test_managers_can_change_the_catalogue_but_not_the_team():
    category = make_category()
    manager = client_for("manager")

    changed = manager.patch(
        reverse("api_v1:admin:category-detail", args=[category.pk]),
        {"name": "Renamed"},
        format="json",
    )
    assert changed.status_code == 200
    assert manager.get(reverse("api_v1:admin:team-list")).status_code == 403
    assert manager.get(reverse("api_v1:admin:audit-list")).status_code == 403


def test_customers_have_no_admin_access():
    assert client_for(None).get(reverse("api_v1:admin:team-list")).status_code == 403


def test_the_owner_can_add_a_team_member_who_can_then_sign_in():
    owner = client_for("owner")

    created = owner.post(
        reverse("api_v1:admin:team-list"),
        {
            "email": "new.manager@example.com",
            "role": "manager",
            "password": PASSWORD,
            "full_name": "Mina",
        },
        format="json",
    )

    assert created.status_code == 201
    assert created.json()["staff_role"] == "manager"
    signed_in = APIClient().post(
        reverse("api_v1:accounts:login"),
        {"email": "new.manager@example.com", "password": PASSWORD},
        format="json",
    )
    assert signed_in.status_code == 200
    assert signed_in.json()["staff_role"] == "manager"


def test_an_owner_cannot_demote_or_remove_themselves_or_the_last_owner():
    owner = client_for("owner")
    url = reverse("api_v1:admin:team-detail", args=[owner.user.pk])

    assert owner.patch(url, {"role": "staff"}, format="json").status_code == 400
    assert owner.patch(url, {"is_active": False}, format="json").status_code == 400


def test_the_last_owner_is_protected_even_from_another_owner_being_demoted_first():
    first, second = client_for("owner", "one@example.com"), client_for("owner", "two@example.com")

    # Two owners: one may demote the other.
    ok = first.patch(
        reverse("api_v1:admin:team-detail", args=[second.user.pk]),
        {"role": "manager"},
        format="json",
    )
    assert ok.status_code == 200
    # Now the demoted one cannot be the route to removing the last owner.
    from apps.accounts.exceptions import TeamChangeNotAllowedError
    from apps.accounts.models import User
    from apps.accounts.services import update_team_member

    with pytest.raises(TeamChangeNotAllowedError):
        update_team_member(
            member=User.objects.get(pk=first.user.pk), acting=second.user, is_active=False
        )


def test_switching_a_member_off_blocks_their_access():
    owner = client_for("owner")
    member = client_for("staff", "temp@example.com")

    owner.patch(
        reverse("api_v1:admin:team-detail", args=[member.user.pk]),
        {"is_active": False},
        format="json",
    )
    member.user.refresh_from_db()
    member.force_authenticate(member.user)

    assert member.get(reverse("api_v1:admin:category-list")).status_code == 403


def test_changes_are_recorded_in_the_audit_trail_for_the_owner_to_read():
    owner = client_for("owner")
    owner.post(reverse("api_v1:admin:category-list"), {"name": "Audit Me"}, format="json")

    entries = owner.get(reverse("api_v1:admin:audit-list")).json()["results"]

    assert entries[0]["actor_email"] == "owner@example.com"
    assert entries[0]["summary"] == "Added a category"
    assert AuditEntry.objects.count() == 1  # reading the trail is not itself a change


def test_failed_and_read_only_requests_leave_no_trace():
    staff = client_for("staff")
    staff.get(reverse("api_v1:admin:category-list"))
    staff.post(reverse("api_v1:admin:category-list"), {"name": "Denied"}, format="json")

    assert AuditEntry.objects.count() == 0
