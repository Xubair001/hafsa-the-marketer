from django.urls import path

from . import views

urlpatterns = [
    path("team/", views.TeamView.as_view(), name="team-list"),
    path("team/<int:user_id>/", views.TeamMemberView.as_view(), name="team-detail"),
]
