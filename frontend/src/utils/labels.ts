import type { Activity, ActivityAction, Role, Task, TaskPriority, TaskStatus, TaskType, UserSummary } from "../types";
import { formatDate, today } from "./dates";

export const STATUS_LABELS: Record<TaskStatus, string> = {
    todo: "À faire",
    in_progress: "En cours",
    in_review: "En revue",
    done: "Terminée",
    cancelled: "Annulée",
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
    low: "Basse",
    medium: "Moyenne",
    high: "Haute",
    urgent: "Urgente",
};

export const TYPE_LABELS: Record<TaskType, string> = {
    task: "Tâche",
    bug: "Bug",
    feature: "Fonctionnalité",
    improvement: "Amélioration",
};

export const ROLE_LABELS: Record<Role, string> = {
    owner: "Propriétaire",
    manager: "Manager",
    member: "Membre",
    viewer: "Lecteur",
};

export const ACTION_LABELS: Record<ActivityAction, string> = {
    created: "Création",
    updated: "Modification",
    status_changed: "Changement de statut",
    assigned: "Assignation",
    commented: "Commentaire",
    attachment_added: "Pièce jointe ajoutée",
    attachment_deleted: "Pièce jointe supprimée",
};

const FIELD_LABELS: Record<string, string> = {
    title: "le titre",
    description: "la description",
    type: "le type",
    priority: "la priorité",
    parent: "la tâche parente",
    start_date: "la date de début",
    due_date: "l'échéance",
    estimated_hours: "l'estimation",
    labels: "les étiquettes",
};

export const STATUSES = Object.keys(STATUS_LABELS) as TaskStatus[];
export const PRIORITIES = Object.keys(PRIORITY_LABELS) as TaskPriority[];
export const TYPES = Object.keys(TYPE_LABELS) as TaskType[];
export const ACTIONS = Object.keys(ACTION_LABELS) as ActivityAction[];

export const isClosed = (status: TaskStatus) => status === "done" || status === "cancelled";

export const isOverdue = (task: Pick<Task, "due_date" | "status">) =>
    task.due_date !== null && task.due_date < today() && !isClosed(task.status);

// L'historique stocke les codes bruts : on les traduit pour l'affichage.
function readable(field: string | null, value: string | null) {
    if (!value) return "aucune valeur";
    if (field === "status") return STATUS_LABELS[value as TaskStatus] ?? value;
    if (field === "priority") return PRIORITY_LABELS[value as TaskPriority] ?? value;
    if (field === "type") return TYPE_LABELS[value as TaskType] ?? value;
    if (field === "start_date" || field === "due_date") return formatDate(value, true);
    if (field === "estimated_hours") return `${Number(value)} h`;
    return value;
}

export function describeActivity(activity: Activity) {
    const { action, field, old_value, new_value } = activity;
    switch (action) {
        case "created":
            return "a créé la tâche";
        case "commented":
            return `a commenté : « ${new_value} »`;
        case "attachment_added":
            return `a ajouté le fichier ${new_value}`;
        case "attachment_deleted":
            return `a supprimé le fichier ${old_value}`;
        case "status_changed":
            return `a changé le statut de « ${readable(field, old_value)} » à « ${readable(field, new_value)} »`;
        case "assigned":
            return new_value ? `a assigné la tâche à ${new_value}` : "a retiré l'assignation";
        default: {
            const label = FIELD_LABELS[field ?? ""] ?? "la tâche";
            if (field === "description") return `a modifié ${label}`;
            return `a modifié ${label} : ${readable(field, old_value)}, puis ${readable(field, new_value)}`;
        }
    }
}

export function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
    return `${(bytes / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}

// Un compte peut ne pas avoir de nom : createsuperuser ne demande que l'email.
export const nameOf = (user: UserSummary | null) =>
    user ? user.full_name || user.email : "Utilisateur supprimé";
