from types import SimpleNamespace

import factory
import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework.test import APIClient

User = get_user_model()

PASSWORD = "Str0ng-Pass!"


class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = User

    email = factory.Sequence(lambda n: f"user{n}@test.local")
    first_name = factory.Faker("first_name", locale="fr_FR")
    last_name = factory.Faker("last_name", locale="fr_FR")

    @classmethod
    def _create(cls, model_class, *args, **kwargs):
        kwargs.setdefault("password", PASSWORD)
        return model_class.objects.create_user(*args, **kwargs)


@pytest.fixture(autouse=True)
def _fast_password_hasher(settings):
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]


@pytest.fixture(autouse=True)
def _clear_cache():
    # Le throttling du login s'appuie sur le cache : on le vide entre les tests.
    cache.clear()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def client_for():
    def make(user):
        client = APIClient()
        client.force_authenticate(user)
        return client

    return make


@pytest.fixture
def user(db):
    return UserFactory()


@pytest.fixture
def admin_user(db):
    return UserFactory(is_staff=True, is_superuser=True)


ROLES = ["owner", "manager", "member", "viewer"]


@pytest.fixture
def team(db):
    """Projet `TM` avec un utilisateur par rôle, plus un `outsider` non membre."""
    from apps.projects.models import Project, ProjectMembership

    users = {name: UserFactory(first_name=name) for name in [*ROLES, "outsider"]}
    project = Project.objects.create(name="Task Management", key="TM", owner=users["owner"])
    for role in ROLES:
        ProjectMembership.objects.create(project=project, user=users[role], role=role)
    return SimpleNamespace(project=project, **users)
