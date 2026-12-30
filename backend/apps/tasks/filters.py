from django.utils import timezone
from django_filters import rest_framework as filters

from .models import Task, TaskActivity


class TaskFilter(filters.FilterSet):
    status = filters.MultipleChoiceFilter(choices=Task.Status.choices)
    priority = filters.MultipleChoiceFilter(choices=Task.Priority.choices)
    type = filters.MultipleChoiceFilter(choices=Task.Type.choices)
    assignee = filters.CharFilter(method="filter_assignee", help_text="Id, `me` ou `none`.")
    parent = filters.CharFilter(method="filter_parent", help_text="Id, ou `none` pour les tâches racines.")
    label = filters.NumberFilter(field_name="labels")
    due_before = filters.DateFilter(field_name="due_date", lookup_expr="lte")
    due_after = filters.DateFilter(field_name="due_date", lookup_expr="gte")
    overdue = filters.BooleanFilter(method="filter_overdue")
    ordering = filters.OrderingFilter(
        fields=(
            ("due_date", "due_date"),
            ("priority_rank", "priority"),
            ("created_at", "created_at"),
            ("updated_at", "updated_at"),
            ("position", "position"),
            ("number", "number"),
        )
    )

    class Meta:
        model = Task
        fields = ["project", "reporter"]

    def _user_or_id(self, queryset, field, value):
        if value == "none":
            return queryset.filter(**{f"{field}__isnull": True})
        if value.isdigit():
            return queryset.filter(**{f"{field}_id": int(value)})
        return queryset.none()

    def filter_assignee(self, queryset, name, value):
        if value == "me":
            return queryset.filter(assignee=self.request.user)
        return self._user_or_id(queryset, "assignee", value)

    def filter_parent(self, queryset, name, value):
        return self._user_or_id(queryset, "parent", value)

    def filter_overdue(self, queryset, name, value):
        overdue = {"due_date__lt": timezone.localdate()}
        open_tasks = queryset.exclude(status__in=Task.CLOSED_STATUSES)
        if value:
            return open_tasks.filter(**overdue)
        return queryset.exclude(pk__in=open_tasks.filter(**overdue).values("pk"))


class ActivityFilter(filters.FilterSet):
    project = filters.NumberFilter(field_name="task__project")

    class Meta:
        model = TaskActivity
        fields = ["actor", "action"]
