from django.contrib import admin

from .models import Label, Project, ProjectMembership


class MembershipInline(admin.TabularInline):
    model = ProjectMembership
    extra = 0
    raw_id_fields = ["user"]


class LabelInline(admin.TabularInline):
    model = Label
    extra = 0


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ["key", "name", "owner", "status", "start_date", "end_date", "created_at"]
    list_filter = ["status"]
    search_fields = ["key", "name", "description"]
    raw_id_fields = ["owner"]
    readonly_fields = ["task_counter", "created_at", "updated_at"]
    inlines = [MembershipInline, LabelInline]

    def save_related(self, request, form, formsets, change):
        super().save_related(request, form, formsets, change)
        project = form.instance
        if not project.memberships.filter(role=ProjectMembership.Role.OWNER).exists():
            project.memberships.update_or_create(
                user=project.owner, defaults={"role": ProjectMembership.Role.OWNER}
            )


@admin.register(ProjectMembership)
class ProjectMembershipAdmin(admin.ModelAdmin):
    list_display = ["project", "user", "role", "joined_at"]
    list_filter = ["role", "project"]
    search_fields = ["user__email", "project__key", "project__name"]
    raw_id_fields = ["user", "project"]
