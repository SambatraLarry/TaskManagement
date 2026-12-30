from django.contrib import admin

from .models import Attachment, Comment, Task, TaskActivity


class CommentInline(admin.TabularInline):
    model = Comment
    extra = 0
    raw_id_fields = ["author"]


class AttachmentInline(admin.TabularInline):
    model = Attachment
    extra = 0
    raw_id_fields = ["uploaded_by"]


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ["reference", "title", "project", "status", "priority", "assignee", "due_date"]
    list_filter = ["status", "priority", "type", "project"]
    list_select_related = ["project", "assignee"]
    search_fields = ["title", "description", "project__key"]
    raw_id_fields = ["parent", "assignee", "reporter"]
    filter_horizontal = ["labels"]
    readonly_fields = ["number", "position", "completed_at", "created_at", "updated_at"]
    inlines = [CommentInline, AttachmentInline]


@admin.register(TaskActivity)
class TaskActivityAdmin(admin.ModelAdmin):
    list_display = ["task", "action", "field", "actor", "created_at"]
    list_filter = ["action"]
    list_select_related = ["task__project", "actor"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
