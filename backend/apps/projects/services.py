from django.db import transaction

from .models import ProjectMembership

Role = ProjectMembership.Role


def unassign_tasks(project, user):
    project.tasks.filter(assignee=user).update(assignee=None)


@transaction.atomic
def remove_member(membership):
    unassign_tasks(membership.project, membership.user)
    membership.delete()


@transaction.atomic
def transfer_ownership(project, new_owner_membership):
    # L'ancien propriétaire est rétrogradé avant la promotion (un seul owner par projet).
    project.memberships.filter(role=Role.OWNER).update(role=Role.MANAGER)
    new_owner_membership.role = Role.OWNER
    new_owner_membership.save(update_fields=["role"])
    project.owner = new_owner_membership.user
    project.save(update_fields=["owner", "updated_at"])
