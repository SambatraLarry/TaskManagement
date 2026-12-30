from datetime import timedelta

from django.db.models import Case, Count, IntegerField, Value, When
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema
from rest_framework import generics, viewsets
from rest_framework.decorators import action
from rest_framework.filters import SearchFilter
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.projects.models import Project, ProjectMembership
from apps.projects.permissions import ProjectScopedPermission, visible_projects

from .filters import ActivityFilter, TaskFilter
from .models import Attachment, Comment, Task, TaskActivity
from .permissions import AuthorOrManagerPermission, TaskPermission
from .serializers import (
    AttachmentSerializer,
    CommentSerializer,
    DashboardSerializer,
    ProjectActivitySerializer,
    TaskActivitySerializer,
    TaskMoveSerializer,
    TaskSerializer,
)
from .services import log_activity, log_changes, move_task, snapshot

Role = ProjectMembership.Role
Action = TaskActivity.Action

PRIORITY_RANK = Case(
    *(When(priority=value, then=Value(rank)) for rank, value in enumerate(Task.Priority.values)),
    output_field=IntegerField(),
)


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [IsAuthenticated, TaskPermission]
    filter_backends = [DjangoFilterBackend, SearchFilter]
    filterset_class = TaskFilter
    search_fields = ["title", "description"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Task.objects.none()
        return (
            Task.objects.filter(project__in=visible_projects(self.request.user))
            .select_related("project", "assignee", "reporter", "parent__project")
            .prefetch_related("labels")
            .annotate(
                subtasks_count=Count("subtasks", distinct=True),
                comments_count=Count("comments", distinct=True),
                priority_rank=PRIORITY_RANK,
            )
            .order_by("position", "id")
        )

    def _refreshed(self, task):
        return self.get_queryset().get(pk=task.pk)

    def perform_create(self, serializer):
        task = serializer.save(reporter=self.request.user)
        log_activity(task, self.request.user, Action.CREATED)
        serializer.instance = self._refreshed(task)

    def perform_update(self, serializer):
        before = snapshot(serializer.instance)
        task = serializer.save()
        log_changes(task, self.request.user, before)
        serializer.instance = self._refreshed(task)

    @extend_schema(request=TaskMoveSerializer, responses=TaskSerializer)
    @action(detail=True, methods=["post"])
    def move(self, request, pk=None):
        task = self.get_object()
        serializer = TaskMoveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        before = snapshot(task)
        move_task(task, **serializer.validated_data)
        log_changes(task, request.user, before)
        return Response(self.get_serializer(self._refreshed(task)).data)

    @extend_schema(responses=TaskActivitySerializer(many=True))
    @action(detail=True, methods=["get"])
    def activity(self, request, pk=None):
        activities = self.get_object().activities.select_related("actor")
        page = self.paginate_queryset(activities)
        return self.get_paginated_response(TaskActivitySerializer(page, many=True).data)


class TaskScopedMixin:
    """Résout la tâche depuis l'URL (`task_pk`) ; 404 si son projet n'est pas visible."""

    write_role = Role.MEMBER

    def get_task(self):
        if not hasattr(self, "_task"):
            self._task = get_object_or_404(
                Task.objects.select_related("project").filter(
                    project__in=visible_projects(self.request.user)
                ),
                pk=self.kwargs["task_pk"],
            )
        return self._task

    def get_project(self):
        return self.get_task().project


class CommentViewSet(TaskScopedMixin, viewsets.ModelViewSet):
    serializer_class = CommentSerializer
    permission_classes = [IsAuthenticated, ProjectScopedPermission, AuthorOrManagerPermission]
    author_field = "author"

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Comment.objects.none()
        return self.get_task().comments.select_related("author", "task__project")

    def perform_create(self, serializer):
        comment = serializer.save(task=self.get_task(), author=self.request.user)
        log_activity(comment.task, self.request.user, Action.COMMENTED, new=comment.content[:200])

    def perform_update(self, serializer):
        serializer.save(is_edited=True)


class AttachmentViewSet(TaskScopedMixin, viewsets.ModelViewSet):
    serializer_class = AttachmentSerializer
    permission_classes = [IsAuthenticated, ProjectScopedPermission, AuthorOrManagerPermission]
    parser_classes = [MultiPartParser, FormParser]
    http_method_names = ["get", "post", "delete", "head", "options"]
    author_field = "uploaded_by"

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Attachment.objects.none()
        return self.get_task().attachments.select_related("uploaded_by", "task__project")

    def perform_create(self, serializer):
        file = serializer.validated_data["file"]
        attachment = serializer.save(
            task=self.get_task(),
            uploaded_by=self.request.user,
            original_name=file.name,
            size=file.size,
            content_type=getattr(file, "content_type", "") or "",
        )
        log_activity(attachment.task, self.request.user, Action.ATTACHMENT_ADDED, new=file.name)

    def perform_destroy(self, instance):
        log_activity(instance.task, self.request.user, Action.ATTACHMENT_DELETED, old=instance.original_name)
        instance.delete()


class DashboardView(APIView):
    @extend_schema(responses=DashboardSerializer)
    def get(self, request):
        today = timezone.localdate()
        active_projects = visible_projects(request.user).filter(status=Project.Status.ACTIVE)
        my_tasks = Task.objects.filter(assignee=request.user, project__in=active_projects)
        open_tasks = my_tasks.exclude(status__in=Task.CLOSED_STATUSES)
        counts = dict(my_tasks.order_by().values_list("status").annotate(total=Count("id")))
        data = {
            "tasks_by_status": {status: counts.get(status, 0) for status in Task.Status.values},
            "overdue": open_tasks.filter(due_date__lt=today).count(),
            "due_soon": open_tasks.filter(due_date__range=(today, today + timedelta(days=7))).count(),
            "active_projects": active_projects.count(),
        }
        return Response(DashboardSerializer(data).data)


class ActivityListView(generics.ListAPIView):
    serializer_class = ProjectActivitySerializer
    filter_backends = [DjangoFilterBackend]
    filterset_class = ActivityFilter

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return TaskActivity.objects.none()
        return TaskActivity.objects.filter(
            task__project__in=visible_projects(self.request.user)
        ).select_related("actor", "task__project")
