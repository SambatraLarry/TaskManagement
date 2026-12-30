from django.conf import settings
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied

from apps.accounts.serializers import UserSummarySerializer
from apps.projects.models import Label, ProjectMembership
from apps.projects.permissions import has_role, visible_projects
from apps.projects.serializers import LabelSerializer

from .models import Attachment, Comment, Task, TaskActivity

Role = ProjectMembership.Role


class TaskSerializer(serializers.ModelSerializer):
    reference = serializers.CharField(read_only=True)
    reporter = UserSummarySerializer(read_only=True)
    assignee_detail = UserSummarySerializer(source="assignee", read_only=True)
    labels_detail = LabelSerializer(source="labels", many=True, read_only=True)
    subtasks_count = serializers.IntegerField(read_only=True)
    comments_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Task
        fields = [
            "id", "reference", "project", "number", "title", "description", "type", "status",
            "priority", "parent", "assignee", "assignee_detail", "reporter", "labels",
            "labels_detail", "start_date", "due_date", "estimated_hours", "position",
            "completed_at", "subtasks_count", "comments_count", "created_at", "updated_at",
        ]
        read_only_fields = ["number", "position", "completed_at", "created_at", "updated_at"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request is None or not request.user.is_authenticated:
            return
        projects = visible_projects(request.user)
        self.fields["project"].queryset = projects
        self.fields["parent"].queryset = Task.objects.filter(project__in=projects)
        self.fields["labels"].child_relation.queryset = Label.objects.filter(project__in=projects)

    def validate(self, attrs):
        task = self.instance
        if task is not None and "project" in attrs and attrs["project"] != task.project:
            raise serializers.ValidationError(
                {"project": "Impossible de déplacer une tâche vers un autre projet."}
            )
        project = attrs.get("project") or task.project

        if "parent" in attrs:
            self._validate_parent(project, attrs["parent"])
        if any(label.project_id != project.pk for label in attrs.get("labels", [])):
            raise serializers.ValidationError(
                {"labels": "Les étiquettes doivent appartenir au projet de la tâche."}
            )

        start = attrs.get("start_date", getattr(task, "start_date", None))
        due = attrs.get("due_date", getattr(task, "due_date", None))
        if start and due and due < start:
            raise serializers.ValidationError(
                {"due_date": "L'échéance doit être postérieure à la date de début."}
            )

        if "assignee" in attrs:
            self._validate_assignee(project, attrs["assignee"])
        return attrs

    def _validate_parent(self, project, parent):
        if parent is None:
            return
        if parent.project_id != project.pk:
            raise serializers.ValidationError({"parent": "La tâche parente doit être du même projet."})
        if parent.parent_id is not None:
            raise serializers.ValidationError({"parent": "Une sous-tâche ne peut pas avoir de sous-tâches."})
        task = self.instance
        if task is not None and (parent.pk == task.pk or task.subtasks.exists()):
            raise serializers.ValidationError(
                {"parent": "Une tâche ayant des sous-tâches ne peut pas devenir une sous-tâche."}
            )

    def _validate_assignee(self, project, assignee):
        user = self.context["request"].user
        previous = self.instance.assignee if self.instance else None
        if assignee == previous:
            return
        if assignee is not None and not project.memberships.filter(user=assignee).exclude(
            role=Role.VIEWER
        ).exists():
            raise serializers.ValidationError(
                {"assignee": "L'assigné doit être membre du projet (hors lecteur)."}
            )
        # Un simple membre ne peut que s'assigner lui-même ou se retirer.
        if not has_role(user, project, Role.MANAGER) and not (
            assignee == user or (assignee is None and previous == user)
        ):
            raise PermissionDenied("Vous ne pouvez assigner une tâche qu'à vous-même.")

    def update(self, instance, validated_data):
        new_status = validated_data.get("status")
        if new_status and new_status != instance.status:
            validated_data["position"] = Task.objects.filter(
                project_id=instance.project_id, status=new_status
            ).count()
        return super().update(instance, validated_data)


class TaskMoveSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Task.Status.choices)
    position = serializers.IntegerField(min_value=0)


class CommentSerializer(serializers.ModelSerializer):
    author = UserSummarySerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ["id", "author", "content", "is_edited", "created_at", "updated_at"]
        read_only_fields = ["is_edited", "created_at", "updated_at"]


class AttachmentSerializer(serializers.ModelSerializer):
    uploaded_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = Attachment
        fields = ["id", "file", "original_name", "size", "content_type", "uploaded_by", "created_at"]
        read_only_fields = ["original_name", "size", "content_type", "created_at"]

    def validate_file(self, file):
        if file.size > settings.MAX_ATTACHMENT_SIZE:
            limit = settings.MAX_ATTACHMENT_SIZE // (1024 * 1024)
            raise serializers.ValidationError(f"Fichier trop volumineux (max {limit} Mo).")
        return file


class TaskActivitySerializer(serializers.ModelSerializer):
    actor = UserSummarySerializer(read_only=True)

    class Meta:
        model = TaskActivity
        fields = ["id", "actor", "action", "field", "old_value", "new_value", "created_at"]


class ActivityTaskSerializer(serializers.ModelSerializer):
    reference = serializers.CharField(read_only=True)
    color = serializers.CharField(source="project.color", read_only=True)

    class Meta:
        model = Task
        fields = ["id", "reference", "title", "project", "color"]


class ProjectActivitySerializer(TaskActivitySerializer):
    task = ActivityTaskSerializer(read_only=True)

    class Meta(TaskActivitySerializer.Meta):
        fields = [*TaskActivitySerializer.Meta.fields, "task"]


class DashboardSerializer(serializers.Serializer):
    tasks_by_status = serializers.DictField(child=serializers.IntegerField())
    overdue = serializers.IntegerField()
    due_soon = serializers.IntegerField()
    active_projects = serializers.IntegerField()
