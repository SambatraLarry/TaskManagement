from django.db import transaction
from django.db.models import Count, OuterRef, Q, Subquery
from drf_spectacular.utils import extend_schema
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .mixins import ProjectScopedMixin
from .models import Label, Project, ProjectMembership
from .permissions import (
    ProjectPermission,
    ProjectScopedPermission,
    manageable_roles,
    visible_projects,
)
from .serializers import (
    LabelSerializer,
    MembershipSerializer,
    ProjectSerializer,
    TransferOwnershipSerializer,
)
from .services import remove_member, transfer_ownership, unassign_tasks

Role = ProjectMembership.Role
CLOSED_STATUSES = ["done", "cancelled"]


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [IsAuthenticated, ProjectPermission]
    filterset_fields = ["status"]
    search_fields = ["name", "key", "description"]
    ordering_fields = ["name", "key", "created_at", "updated_at"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Project.objects.none()
        user = self.request.user
        my_role = ProjectMembership.objects.filter(project=OuterRef("pk"), user=user).values("role")[:1]
        return (
            visible_projects(user)
            .select_related("owner")
            .annotate(
                my_role=Subquery(my_role),
                members_count=Count("memberships", distinct=True),
                open_tasks_count=Count(
                    "tasks", filter=~Q(tasks__status__in=CLOSED_STATUSES), distinct=True
                ),
            )
            .order_by("name")
        )

    @transaction.atomic
    def perform_create(self, serializer):
        project = serializer.save(owner=self.request.user)
        ProjectMembership.objects.create(project=project, user=self.request.user, role=Role.OWNER)
        serializer.instance = self.get_queryset().get(pk=project.pk)

    def _project_response(self, project):
        return Response(self.get_serializer(self.get_queryset().get(pk=project.pk)).data)

    @extend_schema(request=None, responses=ProjectSerializer)
    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        project = self.get_object()
        project.status = Project.Status.ARCHIVED
        project.save(update_fields=["status", "updated_at"])
        return self._project_response(project)

    @extend_schema(request=None, responses=ProjectSerializer)
    @action(detail=True, methods=["post"])
    def unarchive(self, request, pk=None):
        project = self.get_object()
        if not project.is_archived:
            raise ValidationError("Le projet n'est pas archivé.")
        project.status = Project.Status.ACTIVE
        project.save(update_fields=["status", "updated_at"])
        return self._project_response(project)

    @extend_schema(request=TransferOwnershipSerializer, responses=ProjectSerializer)
    @action(detail=True, methods=["post"], url_path="transfer-ownership")
    def transfer_ownership(self, request, pk=None):
        project = self.get_object()
        serializer = TransferOwnershipSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        membership = project.memberships.filter(user=serializer.validated_data["user"]).first()
        if membership is None:
            raise ValidationError({"user": "Le nouveau propriétaire doit être membre du projet."})
        if membership.role == Role.OWNER:
            raise ValidationError({"user": "Cet utilisateur est déjà propriétaire."})
        transfer_ownership(project, membership)
        return self._project_response(project)

    @extend_schema(request=None, responses={204: None})
    @action(detail=True, methods=["post"])
    def leave(self, request, pk=None):
        project = self.get_object()
        membership = project.memberships.filter(user=request.user).first()
        if membership is None:
            raise ValidationError("Vous n'êtes pas membre de ce projet.")
        if membership.role == Role.OWNER:
            raise ValidationError("Transférez la propriété avant de quitter le projet.")
        remove_member(membership)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MembershipViewSet(ProjectScopedMixin, viewsets.ModelViewSet):
    serializer_class = MembershipSerializer
    permission_classes = [IsAuthenticated, ProjectScopedPermission]
    write_role = Role.MANAGER
    search_fields = ["user__email", "user__first_name", "user__last_name"]
    filterset_fields = ["role"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return ProjectMembership.objects.none()
        return self.get_project().memberships.select_related("user")

    def _check_target(self, membership):
        if membership.role not in manageable_roles(self.request.user, membership.project):
            raise PermissionDenied("Vous ne pouvez pas gérer ce membre.")

    def perform_create(self, serializer):
        serializer.save(project=self.get_project())

    def perform_update(self, serializer):
        self._check_target(serializer.instance)
        membership = serializer.save()
        if membership.role == Role.VIEWER:
            unassign_tasks(membership.project, membership.user)

    def perform_destroy(self, instance):
        self._check_target(instance)
        remove_member(instance)


class LabelViewSet(ProjectScopedMixin, viewsets.ModelViewSet):
    serializer_class = LabelSerializer
    permission_classes = [IsAuthenticated, ProjectScopedPermission]
    write_role = Role.MANAGER
    search_fields = ["name"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Label.objects.none()
        return self.get_project().labels.all()

    def perform_create(self, serializer):
        serializer.save(project=self.get_project())
