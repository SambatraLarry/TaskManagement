from django.shortcuts import get_object_or_404

from .permissions import visible_projects


class ProjectScopedMixin:
    """Résout le projet depuis l'URL (`project_pk`) ; 404 s'il n'est pas visible."""

    def get_project(self):
        if not hasattr(self, "_project"):
            self._project = get_object_or_404(
                visible_projects(self.request.user), pk=self.kwargs["project_pk"]
            )
        return self._project

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if not getattr(self, "swagger_fake_view", False):
            context["project"] = self.get_project()
        return context
