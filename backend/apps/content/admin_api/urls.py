from django.urls import path

from . import views

urlpatterns = [
    path("messages/", views.MessageListView.as_view(), name="message-list"),
    path(
        "messages/<int:message_id>/resolve/",
        views.MessageResolveView.as_view(),
        name="message-resolve",
    ),
]
