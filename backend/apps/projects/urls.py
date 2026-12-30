from rest_framework.routers import SimpleRouter

from .views import LabelViewSet, MembershipViewSet, ProjectViewSet

router = SimpleRouter()
router.register("projects", ProjectViewSet, basename="project")
router.register(r"projects/(?P<project_pk>\d+)/members", MembershipViewSet, basename="project-member")
router.register(r"projects/(?P<project_pk>\d+)/labels", LabelViewSet, basename="project-label")

urlpatterns = router.urls
