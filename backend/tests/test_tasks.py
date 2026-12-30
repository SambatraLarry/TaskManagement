from datetime import timedelta

import pytest
from django.utils import timezone

from apps.projects.models import Label, Project, ProjectMembership
from apps.tasks.models import Task, TaskActivity

from .conftest import UserFactory

pytestmark = pytest.mark.django_db

TASKS = "/api/tasks/"


def make_task(team, **kwargs):
    kwargs.setdefault("title", "Tâche")
    kwargs.setdefault("reporter", team.owner)
    return Task.objects.create(project=team.project, **kwargs)


def detail(task, suffix=""):
    return f"{TASKS}{task.pk}/{suffix}"


class TestCreate:
    @pytest.mark.parametrize(
        "role,expected",
        [("owner", 201), ("manager", 201), ("member", 201), ("viewer", 403), ("outsider", 400)],
    )
    def test_permissions(self, client_for, team, role, expected):
        response = client_for(getattr(team, role)).post(
            TASKS, {"project": team.project.pk, "title": "Nouvelle"}
        )
        assert response.status_code == expected

    def test_numbering_and_reference(self, client_for, team):
        client = client_for(team.member)
        refs = [
            client.post(TASKS, {"project": team.project.pk, "title": f"T{i}"}).data["reference"]
            for i in range(3)
        ]
        assert refs == ["TM-1", "TM-2", "TM-3"]

    def test_reporter_and_activity(self, client_for, team):
        response = client_for(team.member).post(TASKS, {"project": team.project.pk, "title": "X"})
        task = Task.objects.get(pk=response.data["id"])
        assert task.reporter == team.member
        assert task.activities.get().action == TaskActivity.Action.CREATED

    def test_position_at_end_of_column(self, team):
        first, second = make_task(team), make_task(team)
        assert (first.position, second.position) == (0, 1)

    def test_archived_project(self, client_for, team):
        team.project.status = Project.Status.ARCHIVED
        team.project.save()
        response = client_for(team.owner).post(TASKS, {"project": team.project.pk, "title": "X"})
        assert response.status_code == 403


class TestValidation:
    def _post(self, client_for, team, user=None, **data):
        payload = {"project": team.project.pk, "title": "X", **data}
        return client_for(user or team.owner).post(TASKS, payload)

    def test_assignee_must_be_member(self, client_for, team):
        assert self._post(client_for, team, assignee=team.outsider.pk).status_code == 400

    def test_assignee_cannot_be_viewer(self, client_for, team):
        assert self._post(client_for, team, assignee=team.viewer.pk).status_code == 400

    def test_manager_assigns_anyone(self, client_for, team):
        response = self._post(client_for, team, user=team.manager, assignee=team.member.pk)
        assert response.status_code == 201

    def test_member_assigns_only_self(self, client_for, team):
        ok = self._post(client_for, team, user=team.member, assignee=team.member.pk)
        ko = self._post(client_for, team, user=team.member, assignee=team.manager.pk)
        assert (ok.status_code, ko.status_code) == (201, 403)

    def test_label_from_other_project(self, client_for, team):
        other = Project.objects.create(name="Autre", key="OT", owner=team.owner)
        label = Label.objects.create(project=other, name="bug")
        assert self._post(client_for, team, labels=[label.pk]).status_code == 400

    def test_label_from_same_project(self, client_for, team):
        label = Label.objects.create(project=team.project, name="bug")
        response = self._post(client_for, team, labels=[label.pk])
        assert response.status_code == 201
        assert response.data["labels_detail"][0]["name"] == "bug"

    def test_due_before_start(self, client_for, team):
        response = self._post(client_for, team, start_date="2026-05-10", due_date="2026-05-01")
        assert response.status_code == 400

    def test_subtask_single_level(self, client_for, team):
        parent = make_task(team)
        child = make_task(team, parent=parent)
        assert self._post(client_for, team, parent=parent.pk).status_code == 201
        assert self._post(client_for, team, parent=child.pk).status_code == 400

    def test_parent_with_subtasks_cannot_become_subtask(self, client_for, team):
        parent, other = make_task(team), make_task(team)
        make_task(team, parent=parent)
        response = client_for(team.owner).patch(detail(parent), {"parent": other.pk})
        assert response.status_code == 400

    def test_cannot_change_project(self, client_for, team):
        other = Project.objects.create(name="Autre", key="OT", owner=team.owner)
        ProjectMembership.objects.create(project=other, user=team.owner, role="owner")
        response = client_for(team.owner).patch(detail(make_task(team)), {"project": other.pk})
        assert response.status_code == 400


class TestUpdateAndDelete:
    @pytest.mark.parametrize(
        "role,expected", [("owner", 200), ("manager", 200), ("member", 403), ("viewer", 403)]
    )
    def test_edit_task_of_someone_else(self, client_for, team, role, expected):
        task = make_task(team)
        response = client_for(getattr(team, role)).patch(detail(task), {"title": "Modifié"})
        assert response.status_code == expected

    def test_member_edits_own_or_assigned_task(self, client_for, team):
        own = make_task(team, reporter=team.member)
        assigned = make_task(team, assignee=team.member)
        client = client_for(team.member)
        assert client.patch(detail(own), {"title": "A"}).status_code == 200
        assert client.patch(detail(assigned), {"status": "in_progress"}).status_code == 200

    def test_member_can_unassign_self(self, client_for, team):
        task = make_task(team, assignee=team.member)
        response = client_for(team.member).patch(detail(task), {"assignee": None}, format="json")
        assert response.status_code == 200

    @pytest.mark.parametrize(
        "role,expected", [("owner", 204), ("manager", 204), ("member", 403), ("viewer", 403)]
    )
    def test_delete_task_of_someone_else(self, client_for, team, role, expected):
        response = client_for(getattr(team, role)).delete(detail(make_task(team)))
        assert response.status_code == expected

    def test_member_deletes_own_task(self, client_for, team):
        task = make_task(team, reporter=team.member)
        assert client_for(team.member).delete(detail(task)).status_code == 204

    def test_member_cannot_delete_assigned_task(self, client_for, team):
        task = make_task(team, assignee=team.member)
        assert client_for(team.member).delete(detail(task)).status_code == 403

    def test_outsider_gets_404(self, client_for, team):
        assert client_for(team.outsider).get(detail(make_task(team))).status_code == 404

    def test_completed_at_follows_status(self, client_for, team):
        task = make_task(team)
        client = client_for(team.owner)
        assert client.patch(detail(task), {"status": "done"}).data["completed_at"] is not None
        assert client.patch(detail(task), {"status": "todo"}).data["completed_at"] is None

    def test_changes_are_logged(self, client_for, team):
        task = make_task(team)
        client_for(team.owner).patch(
            detail(task), {"status": "in_progress", "assignee": team.member.pk, "title": "Nouveau"}
        )
        logged = {(a.action, a.field) for a in task.activities.all()}
        assert logged == {
            ("status_changed", "status"),
            ("assigned", "assignee"),
            ("updated", "title"),
        }
        history = client_for(team.viewer).get(detail(task, "activity/"))
        assert history.status_code == 200
        assert history.data["count"] == 3


class TestMove:
    def test_reorders_target_column(self, client_for, team):
        a, b, c = (make_task(team, title=t) for t in "abc")
        moving = make_task(team, title="d", status="in_progress")
        response = client_for(team.owner).post(
            detail(moving, "move/"), {"status": "todo", "position": 1}
        )
        assert response.status_code == 200
        column = Task.objects.filter(project=team.project, status="todo").order_by("position")
        assert [t.title for t in column] == ["a", "d", "b", "c"]
        assert [t.position for t in column] == [0, 1, 2, 3]

    def test_position_clamped_to_end(self, client_for, team):
        make_task(team)
        moving = make_task(team, status="done")
        client_for(team.owner).post(detail(moving, "move/"), {"status": "todo", "position": 99})
        moving.refresh_from_db()
        assert (moving.status, moving.position) == ("todo", 1)

    def test_viewer_cannot_move(self, client_for, team):
        task = make_task(team)
        response = client_for(team.viewer).post(detail(task, "move/"), {"status": "done", "position": 0})
        assert response.status_code == 403


class TestFilters:
    def test_status_assignee_and_ordering(self, client_for, team):
        make_task(team, title="low", priority="low", assignee=team.member)
        make_task(team, title="urgent", priority="urgent", assignee=team.member)
        make_task(team, title="done", status="done", assignee=team.member)
        make_task(team, title="other", assignee=team.manager)
        client = client_for(team.member)

        response = client.get(TASKS, {"assignee": "me", "status": "todo", "ordering": "-priority"})
        assert [t["title"] for t in response.data["results"]] == ["urgent", "low"]

        response = client.get(TASKS, {"status": ["todo", "done"], "assignee": team.member.pk})
        assert response.data["count"] == 3

    def test_root_tasks_and_overdue(self, client_for, team):
        yesterday = timezone.localdate() - timedelta(days=1)
        parent = make_task(team, title="parent", due_date=yesterday)
        make_task(team, title="child", parent=parent)
        make_task(team, title="closed", due_date=yesterday, status="done")
        client = client_for(team.owner)

        roots = client.get(TASKS, {"parent": "none"}).data["results"]
        assert {t["title"] for t in roots} == {"parent", "closed"}
        assert roots[0]["subtasks_count"] + roots[1]["subtasks_count"] == 1

        overdue = client.get(TASKS, {"overdue": "true"}).data["results"]
        assert [t["title"] for t in overdue] == ["parent"]

    def test_search(self, client_for, team):
        make_task(team, title="Corriger le login")
        make_task(team, title="Autre")
        assert client_for(team.owner).get(TASKS, {"search": "login"}).data["count"] == 1

    def test_only_visible_projects(self, client_for, team):
        other = Project.objects.create(name="Autre", key="OT", owner=team.outsider)
        Task.objects.create(project=other, title="secrète")
        make_task(team)
        assert client_for(team.member).get(TASKS).data["count"] == 1


class TestMembershipSideEffects:
    def test_removed_member_is_unassigned(self, client_for, team):
        task = make_task(team, assignee=team.member)
        membership = team.project.memberships.get(user=team.member)
        client_for(team.owner).delete(f"/api/projects/{team.project.pk}/members/{membership.pk}/")
        task.refresh_from_db()
        assert task.assignee is None

    def test_demoted_to_viewer_is_unassigned(self, client_for, team):
        task = make_task(team, assignee=team.member)
        membership = team.project.memberships.get(user=team.member)
        client_for(team.owner).patch(
            f"/api/projects/{team.project.pk}/members/{membership.pk}/", {"role": "viewer"}
        )
        task.refresh_from_db()
        assert task.assignee is None

    def test_project_open_tasks_count(self, client_for, team):
        make_task(team)
        make_task(team, status="done")
        response = client_for(team.owner).get(f"/api/projects/{team.project.pk}/")
        assert response.data["open_tasks_count"] == 1


class TestDashboard:
    def test_counts(self, client_for, team):
        today = timezone.localdate()
        make_task(team, assignee=team.member, due_date=today - timedelta(days=2))
        make_task(team, assignee=team.member, due_date=today + timedelta(days=3), status="in_progress")
        make_task(team, assignee=team.member, status="done", due_date=today - timedelta(days=1))
        make_task(team, assignee=team.manager)

        data = client_for(team.member).get("/api/dashboard/").data
        assert data["tasks_by_status"] == {
            "todo": 1, "in_progress": 1, "in_review": 0, "done": 1, "cancelled": 0
        }
        assert (data["overdue"], data["due_soon"], data["active_projects"]) == (1, 1, 1)

    def test_archived_projects_are_ignored(self, client_for, team):
        make_task(team, assignee=team.member)
        team.project.status = Project.Status.ARCHIVED
        team.project.save()
        data = client_for(team.member).get("/api/dashboard/").data
        assert data["tasks_by_status"]["todo"] == 0
        assert data["active_projects"] == 0


class TestActivityList:
    URL = "/api/activity/"

    def test_lists_activity_with_task(self, client_for, team):
        client = client_for(team.member)
        created = client.post(TASKS, {"project": team.project.pk, "title": "Suivi"}).data
        response = client.get(self.URL)
        assert response.status_code == 200
        [entry] = response.data["results"]
        assert (entry["action"], entry["actor"]["id"]) == ("created", team.member.pk)
        assert entry["task"] == {
            "id": created["id"], "reference": "TM-1", "title": "Suivi",
            "project": team.project.pk, "color": team.project.color,
        }

    def test_filters(self, client_for, team):
        task = make_task(team)
        TaskActivity.objects.create(task=task, actor=team.owner, action="created")
        TaskActivity.objects.create(task=task, actor=team.member, action="commented")
        client = client_for(team.viewer)
        for params, expected in [
            ({"project": team.project.pk}, 2),
            ({"project": team.project.pk + 1}, 0),
            ({"actor": team.member.pk}, 1),
            ({"action": "created"}, 1),
        ]:
            assert client.get(self.URL, params).data["count"] == expected, params

    def test_only_visible_projects(self, client_for, team, admin_user):
        TaskActivity.objects.create(task=make_task(team), actor=team.owner, action="created")
        assert client_for(team.outsider).get(self.URL).data["count"] == 0
        assert client_for(admin_user).get(self.URL).data["count"] == 1

    def test_anonymous_is_rejected(self, api_client):
        assert api_client.get(self.URL).status_code == 401


def test_numbering_is_per_project(team):
    other = Project.objects.create(name="Autre", key="OT", owner=UserFactory())
    make_task(team)
    assert Task.objects.create(project=other, title="X").number == 1
