from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.accounts.serializers import UserSummarySerializer

from .models import Label, Project, ProjectMembership
from .permissions import manageable_roles

User = get_user_model()
Role = ProjectMembership.Role


class ProjectSerializer(serializers.ModelSerializer):
    owner = UserSummarySerializer(read_only=True)
    my_role = serializers.CharField(read_only=True, allow_null=True)
    members_count = serializers.IntegerField(read_only=True)
    open_tasks_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Project
        fields = [
            "id", "name", "key", "description", "color", "status", "start_date", "end_date",
            "owner", "my_role", "members_count", "open_tasks_count", "created_at", "updated_at",
        ]
        read_only_fields = ["status", "created_at", "updated_at"]

    def to_internal_value(self, data):
        # Clé mise en majuscules avant les validateurs (format + unicité).
        if isinstance(data.get("key"), str):
            data = data.copy()
            data["key"] = data["key"].strip().upper()
        return super().to_internal_value(data)

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError(
                {"end_date": "La date de fin doit être postérieure à la date de début."}
            )
        return attrs


class TransferOwnershipSerializer(serializers.Serializer):
    user = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(is_active=True))


class MembershipSerializer(serializers.ModelSerializer):
    user_detail = UserSummarySerializer(source="user", read_only=True)

    class Meta:
        model = ProjectMembership
        fields = ["id", "user", "user_detail", "role", "joined_at"]
        read_only_fields = ["joined_at"]

    def validate_user(self, user):
        if self.instance is not None:
            if user != self.instance.user:
                raise serializers.ValidationError("Impossible de changer l'utilisateur d'une adhésion.")
            return user
        if not user.is_active:
            raise serializers.ValidationError("Cet utilisateur est désactivé.")
        if self.context["project"].memberships.filter(user=user).exists():
            raise serializers.ValidationError("Cet utilisateur est déjà membre du projet.")
        return user

    def validate_role(self, role):
        if role == Role.OWNER:
            raise serializers.ValidationError(
                "Utilisez le transfert de propriété pour désigner un propriétaire."
            )
        allowed = manageable_roles(self.context["request"].user, self.context["project"])
        if role not in allowed:
            raise serializers.ValidationError("Vous ne pouvez pas attribuer ce rôle.")
        return role


class LabelSerializer(serializers.ModelSerializer):
    class Meta:
        model = Label
        fields = ["id", "name", "color"]

    def validate_name(self, value):
        value = value.strip()
        project = self.context.get("project") or self.instance.project
        duplicates = Label.objects.filter(project=project, name__iexact=value)
        if self.instance is not None:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise serializers.ValidationError("Une étiquette porte déjà ce nom dans ce projet.")
        return value
