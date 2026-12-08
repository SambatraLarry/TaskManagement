import pytest

from .conftest import PASSWORD, UserFactory

pytestmark = pytest.mark.django_db


class TestAuth:
    def test_login_returns_tokens(self, api_client, user):
        response = api_client.post("/api/auth/token/", {"email": user.email, "password": PASSWORD})
        assert response.status_code == 200
        assert {"access", "refresh"} <= response.data.keys()

    def test_login_is_case_insensitive(self, api_client, user):
        response = api_client.post(
            "/api/auth/token/", {"email": user.email.upper(), "password": PASSWORD}
        )
        assert response.status_code == 200

    def test_login_wrong_password(self, api_client, user):
        response = api_client.post("/api/auth/token/", {"email": user.email, "password": "bad"})
        assert response.status_code == 401

    def test_inactive_user_cannot_login(self, api_client):
        user = UserFactory(is_active=False)
        response = api_client.post("/api/auth/token/", {"email": user.email, "password": PASSWORD})
        assert response.status_code == 401

    def test_refresh_and_logout(self, api_client, user):
        tokens = api_client.post(
            "/api/auth/token/", {"email": user.email, "password": PASSWORD}
        ).data
        refreshed = api_client.post("/api/auth/token/refresh/", {"refresh": tokens["refresh"]})
        assert refreshed.status_code == 200

        new_refresh = refreshed.data["refresh"]
        assert api_client.post("/api/auth/logout/", {"refresh": new_refresh}).status_code == 200
        assert api_client.post("/api/auth/token/refresh/", {"refresh": new_refresh}).status_code == 401

    def test_access_token_authenticates(self, api_client, user):
        access = api_client.post(
            "/api/auth/token/", {"email": user.email, "password": PASSWORD}
        ).data["access"]
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        assert api_client.get("/api/auth/me/").data["email"] == user.email

    def test_anonymous_is_rejected(self, api_client):
        assert api_client.get("/api/auth/me/").status_code == 401

    def test_login_is_throttled(self, api_client, user):
        for _ in range(10):
            api_client.post("/api/auth/token/", {"email": user.email, "password": "bad"})
        response = api_client.post("/api/auth/token/", {"email": user.email, "password": PASSWORD})
        assert response.status_code == 429


class TestMe:
    def test_update_profile(self, client_for, user):
        response = client_for(user).patch("/api/auth/me/", {"job_title": "Dev", "email": "x@y.z"})
        assert response.status_code == 200
        user.refresh_from_db()
        assert user.job_title == "Dev"
        assert user.email != "x@y.z"

    def test_change_password(self, client_for, user):
        client = client_for(user)
        response = client.post(
            "/api/auth/me/password/",
            {"old_password": PASSWORD, "new_password": "N3w-Passw0rd!"},
        )
        assert response.status_code == 204
        user.refresh_from_db()
        assert user.check_password("N3w-Passw0rd!")

    def test_change_password_wrong_old(self, client_for, user):
        response = client_for(user).post(
            "/api/auth/me/password/", {"old_password": "bad", "new_password": "N3w-Passw0rd!"}
        )
        assert response.status_code == 400


class TestUsers:
    def test_user_can_search_active_users(self, client_for, user):
        UserFactory(first_name="Zoé")
        UserFactory(first_name="Zoé", is_active=False)
        response = client_for(user).get("/api/users/", {"search": "Zoé"})
        assert response.status_code == 200
        assert response.data["count"] == 1
        assert "is_staff" not in response.data["results"][0]

    def test_user_cannot_create_user(self, client_for, user):
        response = client_for(user).post(
            "/api/users/", {"email": "new@test.local", "password": "N3w-Passw0rd!"}
        )
        assert response.status_code == 403

    def test_admin_creates_user(self, client_for, admin_user):
        response = client_for(admin_user).post(
            "/api/users/", {"email": "New@Test.local", "password": "N3w-Passw0rd!"}
        )
        assert response.status_code == 201
        assert response.data["email"] == "new@test.local"
        assert "password" not in response.data

    def test_admin_create_requires_password(self, client_for, admin_user):
        response = client_for(admin_user).post("/api/users/", {"email": "new@test.local"})
        assert response.status_code == 400

    def test_admin_delete_deactivates(self, client_for, admin_user, user):
        assert client_for(admin_user).delete(f"/api/users/{user.pk}/").status_code == 204
        user.refresh_from_db()
        assert user.is_active is False

    def test_admin_changing_email_keeps_username_in_sync(self, client_for, admin_user, user):
        client_for(admin_user).patch(f"/api/users/{user.pk}/", {"email": "renamed@test.local"})
        user.refresh_from_db()
        assert user.username == user.email == "renamed@test.local"
