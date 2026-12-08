from django.db import transaction

from .models import Task, TaskActivity

Action = TaskActivity.Action

TRACKED_FIELDS = [
    "title", "description", "type", "status", "priority", "parent", "assignee",
    "start_date", "due_date", "estimated_hours",
]
FIELD_ACTIONS = {"status": Action.STATUS_CHANGED, "assignee": Action.ASSIGNED}


def snapshot(task):
    data = {name: _as_text(getattr(task, name)) for name in TRACKED_FIELDS}
    data["labels"] = ", ".join(sorted(label.name for label in task.labels.all())) or None
    return data


def _as_text(value):
    return None if value is None else str(value)


def log_activity(task, actor, action, field=None, old=None, new=None):
    TaskActivity.objects.create(
        task=task, actor=actor, action=action, field=field, old_value=old, new_value=new
    )


def log_changes(task, actor, before):
    after = snapshot(task)
    TaskActivity.objects.bulk_create(
        TaskActivity(
            task=task, actor=actor, action=FIELD_ACTIONS.get(field, Action.UPDATED),
            field=field, old_value=old, new_value=after[field],
        )
        for field, old in before.items()
        if old != after[field]
    )


@transaction.atomic
def move_task(task, status, position):
    """Place la tâche à `position` dans la colonne `status` et renumérote cette colonne."""
    column = list(
        Task.objects.select_for_update()
        .filter(project_id=task.project_id, status=status)
        .exclude(pk=task.pk)
        .order_by("position", "id")
    )
    column.insert(min(position, len(column)), task)
    for index, item in enumerate(column):
        item.position = index
    task.status = status
    task.save()
    Task.objects.bulk_update([item for item in column if item.pk != task.pk], ["position"])
