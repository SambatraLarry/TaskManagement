from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.projects.models import ProjectMembership
from apps.projects.permissions import has_role, require_active, require_role, visible_projects

Role = ProjectMembership.Role


def can_edit_task(user, task):
    if has_role(user, task.project, Role.MANAGER):
        return True
    return has_role(user, task.project, Role.MEMBER) and user.pk in (task.reporter_id, task.assignee_id)


def can_delete_task(user, task):
    if has_role(user, task.project, Role.MANAGER):
        return True
    return has_role(user, task.project, Role.MEMBER) and user.pk == task.reporter_id


class TaskPermission(BasePermission):
    def has_permission(self, request, view):
        if view.action != "create":
            return True
        try:
            project_id = int(request.data.get("project"))
        except (TypeError, ValueError):
            return True  # le serializer renverra l'erreur de validation
        project = visible_projects(request.user).filter(pk=project_id).first()
        if project is not None:
            require_active(project)
            require_role(request.user, project, Role.MEMBER)
        return True

    def has_object_permission(self, request, view, task):
        if request.method in SAFE_METHODS:
            return True
        require_active(task.project)
        allowed = (can_delete_task if view.action == "destroy" else can_edit_task)(request.user, task)
        if not allowed:
            raise PermissionDenied("Vous ne pouvez pas modifier cette tâche.")
        return True


class AuthorOrManagerPermission(BasePermission):
    """Commentaires / pièces jointes : modification par l'auteur, suppression par l'auteur ou un manager."""

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        is_author = getattr(obj, view.author_field + "_id") == request.user.pk
        if view.action == "destroy":
            allowed = is_author or has_role(request.user, obj.task.project, Role.MANAGER)
        else:
            allowed = is_author
        if not allowed:
            raise PermissionDenied("Action réservée à l'auteur ou à un manager du projet.")
        return True
