from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import (
    ActivityListView,
    AttachmentViewSet,
    CommentViewSet,
    DashboardView,
    TaskViewSet,
)

router = SimpleRouter()
router.register("tasks", TaskViewSet, basename="task")
router.register(r"tasks/(?P<task_pk>\d+)/comments", CommentViewSet, basename="task-comment")
router.register(r"tasks/(?P<task_pk>\d+)/attachments", AttachmentViewSet, basename="task-attachment")

urlpatterns = [
    path("dashboard/", DashboardView.as_view(), name="dashboard"),
    path("activity/", ActivityListView.as_view(), name="activity"),
    *router.urls,
]
