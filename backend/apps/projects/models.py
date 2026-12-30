from django.conf import settings
from django.core.validators import RegexValidator
from django.db import models
from django.db.models import F, Q

hex_color_validator = RegexValidator(r"^#[0-9A-Fa-f]{6}$", "Couleur hexadécimale attendue (#RRGGBB).")


class Project(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Actif"
        ARCHIVED = "archived", "Archivé"

    name = models.CharField("nom", max_length=150)
    key = models.CharField(
        "clé",
        max_length=10,
        unique=True,
        validators=[
            RegexValidator(
                r"^[A-Z][A-Z0-9]{1,9}$",
                "2 à 10 caractères : majuscules et chiffres, commençant par une lettre.",
            )
        ],
    )
    description = models.TextField("description", blank=True)
    color = models.CharField("couleur", max_length=7, default="#3B82F6", validators=[hex_color_validator])
    status = models.CharField("statut", max_length=10, choices=Status.choices, default=Status.ACTIVE)
    start_date = models.DateField("date de début", null=True, blank=True)
    end_date = models.DateField("date de fin", null=True, blank=True)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="owned_projects",
        verbose_name="propriétaire",
    )
    members = models.ManyToManyField(
        settings.AUTH_USER_MODEL, through="ProjectMembership", related_name="projects"
    )
    task_counter = models.PositiveIntegerField(default=0, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "projet"
        verbose_name_plural = "projets"
        ordering = ["name"]
        constraints = [
            models.CheckConstraint(
                condition=Q(start_date__isnull=True)
                | Q(end_date__isnull=True)
                | Q(end_date__gte=F("start_date")),
                name="project_end_after_start",
            ),
        ]

    def __str__(self):
        return f"{self.key} — {self.name}"

    @property
    def is_archived(self):
        return self.status == self.Status.ARCHIVED


class ProjectMembership(models.Model):
    class Role(models.TextChoices):
        OWNER = "owner", "Propriétaire"
        MANAGER = "manager", "Manager"
        MEMBER = "member", "Membre"
        VIEWER = "viewer", "Lecteur"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="memberships")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="memberships"
    )
    role = models.CharField("rôle", max_length=10, choices=Role.choices, default=Role.MEMBER)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "membre"
        verbose_name_plural = "membres"
        ordering = ["project", "user__first_name", "user__last_name"]
        constraints = [
            models.UniqueConstraint(fields=["project", "user"], name="unique_project_member"),
            models.UniqueConstraint(
                fields=["project"], condition=Q(role="owner"), name="one_owner_per_project"
            ),
        ]

    def __str__(self):
        return f"{self.user} ({self.get_role_display()}) — {self.project.key}"


class Label(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="labels")
    name = models.CharField("nom", max_length=50)
    color = models.CharField("couleur", max_length=7, default="#6B7280", validators=[hex_color_validator])

    class Meta:
        verbose_name = "étiquette"
        verbose_name_plural = "étiquettes"
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["project", "name"], name="unique_label_per_project"),
        ]

    def __str__(self):
        return self.name
