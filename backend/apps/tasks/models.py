from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models, transaction
from django.db.models import F, Q
from django.db.models.signals import post_delete
from django.dispatch import receiver
from django.utils import timezone

from apps.projects.models import Label, Project


class Task(models.Model):
    class Type(models.TextChoices):
        TASK = "task", "Tâche"
        BUG = "bug", "Bug"
        FEATURE = "feature", "Fonctionnalité"
        IMPROVEMENT = "improvement", "Amélioration"

    class Status(models.TextChoices):
        TODO = "todo", "À faire"
        IN_PROGRESS = "in_progress", "En cours"
        IN_REVIEW = "in_review", "En revue"
        DONE = "done", "Terminée"
        CANCELLED = "cancelled", "Annulée"

    class Priority(models.TextChoices):
        LOW = "low", "Basse"
        MEDIUM = "medium", "Moyenne"
        HIGH = "high", "Haute"
        URGENT = "urgent", "Urgente"

    CLOSED_STATUSES = [Status.DONE, Status.CANCELLED]

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="tasks")
    number = models.PositiveIntegerField("numéro", editable=False)
    title = models.CharField("titre", max_length=255)
    description = models.TextField("description", blank=True)
    type = models.CharField("type", max_length=20, choices=Type.choices, default=Type.TASK)
    status = models.CharField("statut", max_length=20, choices=Status.choices, default=Status.TODO)
    priority = models.CharField(
        "priorité", max_length=10, choices=Priority.choices, default=Priority.MEDIUM
    )
    parent = models.ForeignKey(
        "self", on_delete=models.CASCADE, null=True, blank=True, related_name="subtasks",
        verbose_name="tâche parente",
    )
    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="assigned_tasks", verbose_name="assigné à",
    )
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="reported_tasks", verbose_name="créée par",
    )
    labels = models.ManyToManyField(Label, blank=True, related_name="tasks", verbose_name="étiquettes")
    start_date = models.DateField("date de début", null=True, blank=True)
    due_date = models.DateField("échéance", null=True, blank=True)
    estimated_hours = models.DecimalField(
        "estimation (h)", max_digits=6, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(0)],
    )
    position = models.PositiveIntegerField("position", default=0)
    completed_at = models.DateTimeField("terminée le", null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "tâche"
        verbose_name_plural = "tâches"
        ordering = ["position", "id"]
        constraints = [
            models.UniqueConstraint(fields=["project", "number"], name="unique_task_number_per_project"),
            models.CheckConstraint(
                condition=Q(start_date__isnull=True)
                | Q(due_date__isnull=True)
                | Q(due_date__gte=F("start_date")),
                name="task_due_after_start",
            ),
        ]
        indexes = [
            models.Index(fields=["project", "status", "position"]),
            models.Index(fields=["due_date"]),
        ]

    def __str__(self):
        return f"{self.reference} {self.title}"

    @property
    def reference(self):
        return f"{self.project.key}-{self.number}"

    def save(self, *args, **kwargs):
        if self.status == self.Status.DONE:
            self.completed_at = self.completed_at or timezone.now()
        else:
            self.completed_at = None

        if not self._state.adding:
            return super().save(*args, **kwargs)

        # Verrou sur le projet : numéros séquentiels sans doublon, même en création concurrente.
        with transaction.atomic():
            project = Project.objects.select_for_update().get(pk=self.project_id)
            project.task_counter += 1
            project.save(update_fields=["task_counter"])
            self.number = project.task_counter
            self.position = Task.objects.filter(project_id=self.project_id, status=self.status).count()
            super().save(*args, **kwargs)


class Comment(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="comments"
    )
    content = models.TextField("contenu")
    is_edited = models.BooleanField("modifié", default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "commentaire"
        verbose_name_plural = "commentaires"
        ordering = ["created_at"]

    def __str__(self):
        return f"Commentaire de {self.author} sur {self.task.reference}"


class Attachment(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="attachments")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="attachments"
    )
    file = models.FileField("fichier", upload_to="attachments/%Y/%m/")
    original_name = models.CharField("nom d'origine", max_length=255)
    size = models.PositiveBigIntegerField("taille (octets)")
    content_type = models.CharField("type MIME", max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "pièce jointe"
        verbose_name_plural = "pièces jointes"
        ordering = ["-created_at"]

    def __str__(self):
        return self.original_name


@receiver(post_delete, sender=Attachment)
def delete_attachment_file(sender, instance, **kwargs):
    # Supprime aussi le fichier physique (y compris lors d'une suppression en cascade).
    instance.file.delete(save=False)


class TaskActivity(models.Model):
    class Action(models.TextChoices):
        CREATED = "created", "Création"
        UPDATED = "updated", "Modification"
        STATUS_CHANGED = "status_changed", "Changement de statut"
        ASSIGNED = "assigned", "Assignation"
        COMMENTED = "commented", "Commentaire"
        ATTACHMENT_ADDED = "attachment_added", "Pièce jointe ajoutée"
        ATTACHMENT_DELETED = "attachment_deleted", "Pièce jointe supprimée"

    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="activities")
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="task_activities"
    )
    action = models.CharField("action", max_length=30, choices=Action.choices)
    field = models.CharField("champ", max_length=50, null=True, blank=True)
    old_value = models.TextField("ancienne valeur", null=True, blank=True)
    new_value = models.TextField("nouvelle valeur", null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "activité"
        verbose_name_plural = "historique"
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.get_action_display()} — {self.task.reference}"
