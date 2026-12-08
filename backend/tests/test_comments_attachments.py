import os

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.tasks.models import Attachment, Comment, Task, TaskActivity

pytestmark = pytest.mark.django_db


@pytest.fixture
def task(team):
    return Task.objects.create(project=team.project, title="Tâche", reporter=team.owner)


@pytest.fixture(autouse=True)
def _media_in_tmp(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


def comments_url(task, pk=None):
    return f"/api/tasks/{task.pk}/comments/" + (f"{pk}/" if pk else "")


def attachments_url(task, pk=None):
    return f"/api/tasks/{task.pk}/attachments/" + (f"{pk}/" if pk else "")


class TestComments:
    @pytest.mark.parametrize(
        "role,expected",
        [("owner", 201), ("manager", 201), ("member", 201), ("viewer", 403), ("outsider", 404)],
    )
    def test_create(self, client_for, team, task, role, expected):
        response = client_for(getattr(team, role)).post(comments_url(task), {"content": "Salut"})
        assert response.status_code == expected

    def test_create_logs_activity(self, client_for, team, task):
        client_for(team.member).post(comments_url(task), {"content": "Salut"})
        assert task.activities.filter(action=TaskActivity.Action.COMMENTED).exists()

    def test_viewer_reads(self, client_for, team, task):
        Comment.objects.create(task=task, author=team.member, content="x")
        assert client_for(team.viewer).get(comments_url(task)).data["count"] == 1

    def test_only_author_edits(self, client_for, team, task):
        comment = Comment.objects.create(task=task, author=team.member, content="x")
        assert client_for(team.manager).patch(comments_url(task, comment.pk), {"content": "y"}).status_code == 403
        response = client_for(team.member).patch(comments_url(task, comment.pk), {"content": "y"})
        assert response.status_code == 200
        assert response.data["is_edited"] is True

    @pytest.mark.parametrize(
        "role,expected", [("member", 204), ("manager", 204), ("owner", 204)]
    )
    def test_delete_by_author_or_manager(self, client_for, team, task, role, expected):
        comment = Comment.objects.create(task=task, author=team.member, content="x")
        assert client_for(getattr(team, role)).delete(comments_url(task, comment.pk)).status_code == expected

    def test_other_member_cannot_delete(self, client_for, team, task):
        comment = Comment.objects.create(task=task, author=team.manager, content="x")
        assert client_for(team.member).delete(comments_url(task, comment.pk)).status_code == 403


class TestAttachments:
    def _upload(self, client, task, content=b"hello", name="note.txt"):
        file = SimpleUploadedFile(name, content, content_type="text/plain")
        return client.post(attachments_url(task), {"file": file}, format="multipart")

    def test_upload(self, client_for, team, task):
        response = self._upload(client_for(team.member), task)
        assert response.status_code == 201
        assert (response.data["original_name"], response.data["size"]) == ("note.txt", 5)
        assert task.activities.filter(action=TaskActivity.Action.ATTACHMENT_ADDED).exists()

    def test_viewer_cannot_upload(self, client_for, team, task):
        assert self._upload(client_for(team.viewer), task).status_code == 403

    def test_size_limit(self, client_for, team, task, settings):
        settings.MAX_ATTACHMENT_SIZE = 4
        assert self._upload(client_for(team.member), task).status_code == 400

    def test_delete_removes_file(self, client_for, team, task):
        self._upload(client_for(team.member), task)
        attachment = Attachment.objects.get()
        path = attachment.file.path
        assert client_for(team.manager).delete(attachments_url(task, attachment.pk)).status_code == 204
        assert not Attachment.objects.exists()
        assert not os.path.exists(path)

    def test_other_member_cannot_delete(self, client_for, team, task):
        self._upload(client_for(team.manager), task)
        attachment = Attachment.objects.get()
        assert client_for(team.member).delete(attachments_url(task, attachment.pk)).status_code == 403

    def test_no_update(self, client_for, team, task):
        self._upload(client_for(team.member), task)
        attachment = Attachment.objects.get()
        response = client_for(team.member).patch(attachments_url(task, attachment.pk), {})
        assert response.status_code == 405
