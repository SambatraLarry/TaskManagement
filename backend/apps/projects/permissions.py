from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import Project, ProjectMembership

Role = ProjectMembership.Role
ROLE_RANK = {Role.VIEWER: 0, Role.MEMBER: 1, Role.MANAGER: 2, Role.OWNER: 3}


def visible_projects(user):
    if user.is_staff:
        return Project.objects.all()
    # Sous-requête plutôt que jointure : évite de fausser les Count() annotés ensuite.
    return Project.objects.filter(
        pk__in=ProjectMembership.objects.filter(user=user).values("project")
    )


def get_role(user, project):
    return (
        ProjectMembership.objects.filter(project=project, user=user)
        .values_list("role", flat=True)
        .first()
    )


def has_role(user, project, min_role):
    if user.is_staff:
        return True
    role = get_role(user, project)
    return role is not None and ROLE_RANK[role] >= ROLE_RANK[min_role]


def require_role(user, project, min_role):
    if not has_role(user, project, min_role):
        raise PermissionDenied("Droits insuffisants sur ce projet.")


def require_active(project):
    if project.is_archived:
        raise PermissionDenied("Projet archivé : lecture seule.")


def manageable_roles(user, project):
    """Rôles qu'un utilisateur peut attribuer, modifier ou retirer."""
    if has_role(user, project, Role.OWNER):
        return {Role.MANAGER, Role.MEMBER, Role.VIEWER}
    if has_role(user, project, Role.MANAGER):
        return {Role.MEMBER, Role.VIEWER}
    return set()


class ProjectPermission(BasePermission):
    action_roles = {
        "update": Role.MANAGER,
        "partial_update": Role.MANAGER,
        "destroy": Role.OWNER,
        "archive": Role.OWNER,
        "unarchive": Role.OWNER,
        "transfer_ownership": Role.OWNER,
    }
    allowed_when_archived = {"destroy", "unarchive", "leave"}

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        if view.action not in self.allowed_when_archived:
            require_active(obj)
        if view.action in self.action_roles:
            require_role(request.user, obj, self.action_roles[view.action])
        return True


class ProjectScopedPermission(BasePermission):
    """Vues rattachées à un projet : lecture pour tout membre, écriture selon `view.write_role`."""

    def has_permission(self, request, view):
        project = view.get_project()
        if request.method in SAFE_METHODS:
            return True
        require_active(project)
        require_role(request.user, project, view.write_role)
        return True
