import pytest

from apps.projects.models import Label, Project, ProjectMembership

from .conftest import UserFactory

pytestmark = pytest.mark.django_db

Role = ProjectMembership.Role


def url(project, suffix=""):
    return f"/api/projects/{project.pk}/{suffix}"


class TestProjectCrud:
    def test_create_makes_creator_owner(self, client_for, user):
        response = client_for(user).post("/api/projects/", {"name": "Site web", "key": "web"})
        assert response.status_code == 201
        assert response.data["key"] == "WEB"
        assert response.data["my_role"] == "owner"
        assert response.data["members_count"] == 1
        project = Project.objects.get(key="WEB")
        assert project.owner == user
        assert project.memberships.get(user=user).role == Role.OWNER

    @pytest.mark.parametrize("key", ["A", "1AB", "TOO-LONG", "ABCDEFGHIJK"])
    def test_invalid_key(self, client_for, user, key):
        response = client_for(user).post("/api/projects/", {"name": "X", "key": key})
        assert response.status_code == 400

    def test_duplicate_key(self, client_for, team):
        response = client_for(team.owner).post("/api/projects/", {"name": "X", "key": "tm"})
        assert response.status_code == 400

    def test_end_date_before_start(self, client_for, user):
        response = client_for(user).post(
            "/api/projects/",
            {"name": "X", "key": "XX", "start_date": "2026-05-10", "end_date": "2026-05-01"},
        )
        assert response.status_code == 400

    def test_list_only_member_projects(self, client_for, team):
        Project.objects.create(name="Autre", key="OT", owner=team.outsider)
        response = client_for(team.viewer).get("/api/projects/")
        assert [p["key"] for p in response.data["results"]] == ["TM"]
        assert response.data["results"][0]["members_count"] == 4

    def test_admin_sees_all_projects(self, client_for, team, admin_user):
        Project.objects.create(name="Autre", key="OT", owner=team.outsider)
        assert client_for(admin_user).get("/api/projects/").data["count"] == 2

    def test_outsider_gets_404(self, client_for, team):
        assert client_for(team.outsider).get(url(team.project)).status_code == 404


class TestProjectPermissions:
    @pytest.mark.parametrize(
        "role,expected", [("owner", 200), ("manager", 200), ("member", 403), ("viewer", 403)]
    )
    def test_update(self, client_for, team, role, expected):
        response = client_for(getattr(team, role)).patch(url(team.project), {"name": "Nouveau"})
        assert response.status_code == expected

    @pytest.mark.parametrize(
        "role,expected", [("owner", 204), ("manager", 403), ("member", 403), ("viewer", 403)]
    )
    def test_delete(self, client_for, team, role, expected):
        response = client_for(getattr(team, role)).delete(url(team.project))
        assert response.status_code == expected

    @pytest.mark.parametrize(
        "role,expected", [("owner", 200), ("manager", 403), ("member", 403), ("viewer", 403)]
    )
    def test_archive(self, client_for, team, role, expected):
        response = client_for(getattr(team, role)).post(url(team.project, "archive/"))
        assert response.status_code == expected

    def test_archived_project_is_read_only(self, client_for, team):
        team.project.status = Project.Status.ARCHIVED
        team.project.save()
        owner = client_for(team.owner)
        assert owner.get(url(team.project)).status_code == 200
        assert owner.patch(url(team.project), {"name": "X"}).status_code == 403
        assert owner.post(url(team.project, "labels/"), {"name": "bug"}).status_code == 403

        response = owner.post(url(team.project, "unarchive/"))
        assert response.status_code == 200
        assert response.data["status"] == "active"

    def test_unarchive_active_project(self, client_for, team):
        assert client_for(team.owner).post(url(team.project, "unarchive/")).status_code == 400

    def test_admin_can_update_any_project(self, client_for, team, admin_user):
        response = client_for(admin_user).patch(url(team.project), {"name": "Par admin"})
        assert response.status_code == 200


class TestOwnershipAndLeave:
    def test_transfer_ownership(self, client_for, team):
        response = client_for(team.owner).post(
            url(team.project, "transfer-ownership/"), {"user": team.member.pk}
        )
        assert response.status_code == 200
        team.project.refresh_from_db()
        assert team.project.owner == team.member
        roles = dict(team.project.memberships.values_list("user_id", "role"))
        assert roles[team.member.pk] == Role.OWNER
        assert roles[team.owner.pk] == Role.MANAGER

    def test_transfer_to_non_member(self, client_for, team):
        response = client_for(team.owner).post(
            url(team.project, "transfer-ownership/"), {"user": team.outsider.pk}
        )
        assert response.status_code == 400

    def test_manager_cannot_transfer(self, client_for, team):
        response = client_for(team.manager).post(
            url(team.project, "transfer-ownership/"), {"user": team.member.pk}
        )
        assert response.status_code == 403

    def test_member_leaves(self, client_for, team):
        assert client_for(team.member).post(url(team.project, "leave/")).status_code == 204
        assert not team.project.memberships.filter(user=team.member).exists()

    def test_owner_cannot_leave(self, client_for, team):
        assert client_for(team.owner).post(url(team.project, "leave/")).status_code == 400


class TestMembers:
    def test_any_member_lists_members(self, client_for, team):
        response = client_for(team.viewer).get(url(team.project, "members/"))
        assert response.status_code == 200
        assert response.data["count"] == 4

    @pytest.mark.parametrize(
        "actor,role,expected",
        [
            ("owner", "manager", 201),
            ("owner", "viewer", 201),
            ("manager", "member", 201),
            ("manager", "manager", 400),
            ("owner", "owner", 400),
            ("member", "viewer", 403),
            ("viewer", "viewer", 403),
        ],
    )
    def test_add_member(self, client_for, team, actor, role, expected):
        newcomer = UserFactory()
        response = client_for(getattr(team, actor)).post(
            url(team.project, "members/"), {"user": newcomer.pk, "role": role}
        )
        assert response.status_code == expected

    def test_add_existing_member(self, client_for, team):
        response = client_for(team.owner).post(
            url(team.project, "members/"), {"user": team.member.pk, "role": "viewer"}
        )
        assert response.status_code == 400

    def test_add_inactive_user(self, client_for, team):
        inactive = UserFactory(is_active=False)
        response = client_for(team.owner).post(
            url(team.project, "members/"), {"user": inactive.pk, "role": "member"}
        )
        assert response.status_code == 400

    def _membership(self, team, user):
        return team.project.memberships.get(user=user)

    def test_manager_changes_member_role(self, client_for, team):
        membership = self._membership(team, team.member)
        response = client_for(team.manager).patch(
            url(team.project, f"members/{membership.pk}/"), {"role": "viewer"}
        )
        assert response.status_code == 200

    def test_manager_cannot_touch_other_manager(self, client_for, team):
        other = UserFactory()
        membership = ProjectMembership.objects.create(project=team.project, user=other, role="manager")
        client = client_for(team.manager)
        target = url(team.project, f"members/{membership.pk}/")
        assert client.patch(target, {"role": "viewer"}).status_code == 403
        assert client.delete(target).status_code == 403

    def test_owner_membership_is_protected(self, client_for, team):
        membership = self._membership(team, team.owner)
        target = url(team.project, f"members/{membership.pk}/")
        assert client_for(team.owner).delete(target).status_code == 403
        assert client_for(team.owner).patch(target, {"role": "member"}).status_code == 403

    def test_owner_removes_manager(self, client_for, team):
        membership = self._membership(team, team.manager)
        response = client_for(team.owner).delete(url(team.project, f"members/{membership.pk}/"))
        assert response.status_code == 204

    def test_outsider_gets_404(self, client_for, team):
        assert client_for(team.outsider).get(url(team.project, "members/")).status_code == 404


class TestLabels:
    @pytest.mark.parametrize(
        "role,expected", [("owner", 201), ("manager", 201), ("member", 403), ("viewer", 403)]
    )
    def test_create(self, client_for, team, role, expected):
        response = client_for(getattr(team, role)).post(
            url(team.project, "labels/"), {"name": "bug", "color": "#FF0000"}
        )
        assert response.status_code == expected

    def test_duplicate_name_case_insensitive(self, client_for, team):
        Label.objects.create(project=team.project, name="Bug")
        response = client_for(team.owner).post(url(team.project, "labels/"), {"name": "bug"})
        assert response.status_code == 400

    def test_same_name_in_other_project(self, client_for, team):
        other = Project.objects.create(name="Autre", key="OT", owner=team.owner)
        Label.objects.create(project=other, name="bug")
        response = client_for(team.owner).post(url(team.project, "labels/"), {"name": "bug"})
        assert response.status_code == 201

    def test_invalid_color(self, client_for, team):
        response = client_for(team.owner).post(
            url(team.project, "labels/"), {"name": "bug", "color": "red"}
        )
        assert response.status_code == 400

    def test_member_can_read(self, client_for, team):
        Label.objects.create(project=team.project, name="bug")
        assert client_for(team.viewer).get(url(team.project, "labels/")).data["count"] == 1
