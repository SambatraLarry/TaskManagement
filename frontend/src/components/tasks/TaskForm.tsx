import type { FormEvent } from "react";
import { useLabels, useTasks } from "../../hooks/queries";
import { fieldErrors, useApiMutation } from "../../hooks/useApiMutation";
import { useAssigneeOptions } from "../../hooks/useAssigneeOptions";
import * as api from "../../services/api";
import type { Access } from "../../services/permissions";
import type { Project, Task, TaskInput, TaskPriority, TaskStatus, TaskType } from "../../types";
import {
    nameOf,
    PRIORITIES,
    PRIORITY_LABELS,
    STATUS_LABELS,
    STATUSES,
    TYPE_LABELS,
    TYPES,
} from "../../utils/labels";
import Dialog from "../ui/Dialog";
import Field from "../ui/Field";
import FormError from "../ui/FormError";
import { InlineError } from "../ui/States";

interface Props {
    project: Project;
    access: Access;
    task?: Task;
    parent?: Task;
    initial?: Partial<TaskInput>;
    onClose: () => void;
}

export default function TaskForm({ project, access, task, parent, initial, onClose }: Props) {
    const labels = useLabels(project.id);
    const roots = useTasks({ project: project.id, parent: "none", page_size: 100, ordering: "-number" });
    const assignee = useAssigneeOptions(project.id, access, task?.assignee_detail ?? null);
    const save = useApiMutation(
        (input: TaskInput) =>
            task
                ? api.updateTask({ id: task.id, ...input })
                : api.createTask({ project: project.id, ...input }),
        { success: task ? "Tâche enregistrée" : "Tâche créée", showsFieldErrors: true },
    );
    const errors = fieldErrors(save.error);
    const canHaveParent = !task || task.subtasks_count === 0;

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const text = (name: string) => String(data.get(name) ?? "").trim();
        const id = (name: string, fallback: number | null) =>
            data.has(name) ? Number(data.get(name)) || null : fallback;
        const hours = text("estimated_hours");
        save.mutate(
            {
                title: text("title"),
                description: text("description"),
                type: text("type") as TaskType,
                status: text("status") as TaskStatus,
                priority: text("priority") as TaskPriority,
                parent: id("parent", null),
                assignee: id("assignee", task?.assignee ?? null),
                labels: data.getAll("labels").map(Number),
                start_date: text("start_date") || null,
                due_date: text("due_date") || null,
                estimated_hours: hours ? Number(hours).toFixed(2) : null,
            },
            { onSuccess: onClose },
        );
    };

    const isReady = labels.isSuccess && roots.isSuccess;

    return (
        <Dialog title={task ? `Modifier ${task.reference}` : parent ? "Nouvelle sous-tâche" : "Nouvelle tâche"} onClose={onClose} startsDirty={Boolean(initial?.title)}>
            <InlineError query={labels} />
            <InlineError query={roots} />
            {!isReady ? (
                <p className="text-muted">{!labels.error && !roots.error && "Chargement…"}</p>
            ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <Field label="Titre" error={errors.title}>
                        <input name="title" required maxLength={255} defaultValue={task?.title ?? initial?.title} className="field" />
                    </Field>
                    <Field label="Description">
                        <textarea name="description" rows={4} defaultValue={task?.description} className="field" />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Field label="Type">
                            <select name="type" defaultValue={task?.type ?? "task"} className="field">
                                {TYPES.map((type) => (
                                    <option key={type} value={type}>{TYPE_LABELS[type]}</option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Statut">
                            <select name="status" defaultValue={task?.status ?? initial?.status ?? "todo"} className="field">
                                {STATUSES.map((status) => (
                                    <option key={status} value={status}>{STATUS_LABELS[status]}</option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Priorité">
                            <select name="priority" defaultValue={task?.priority ?? initial?.priority ?? "medium"} className="field">
                                {PRIORITIES.map((priority) => (
                                    <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>
                                ))}
                            </select>
                        </Field>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Assignée à" error={errors.assignee}>
                            <select
                                key={assignee.options.length}
                                name="assignee"
                                defaultValue={task?.assignee ?? initial?.assignee ?? ""}
                                disabled={assignee.isLocked}
                                className="field"
                            >
                                <option value="">Personne</option>
                                {assignee.options.map((user) => (
                                    <option key={user.id} value={user.id}>{nameOf(user)}</option>
                                ))}
                            </select>
                        </Field>
                        {canHaveParent && (
                            <Field label="Tâche parente" error={errors.parent}>
                                <select name="parent" defaultValue={task?.parent ?? parent?.id ?? ""} className="field">
                                    <option value="">Aucune</option>
                                    {roots.data.results
                                        .filter((root) => root.id !== task?.id)
                                        .map((root) => (
                                            <option key={root.id} value={root.id}>
                                                {root.reference} {root.title}
                                            </option>
                                        ))}
                                </select>
                            </Field>
                        )}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Field label="Début">
                            <input type="date" name="start_date" defaultValue={task?.start_date ?? ""} className="field" />
                        </Field>
                        <Field label="Échéance" error={errors.due_date}>
                            <input type="date" name="due_date" defaultValue={task?.due_date ?? initial?.due_date ?? ""} className="field" />
                        </Field>
                        <Field label="Estimation (h)">
                            <input
                                type="number"
                                name="estimated_hours"
                                min={0}
                                max={9999}
                                step={0.25}
                                defaultValue={task?.estimated_hours ? Number(task.estimated_hours) : ""}
                                className="field"
                            />
                        </Field>
                    </div>
                    {labels.data.results.length > 0 && (
                        <fieldset>
                            <legend className="mb-1.5 text-sm font-medium">Étiquettes</legend>
                            <div className="flex flex-wrap gap-x-5">
                                {labels.data.results.map((label) => (
                                    <label key={label.id} className="flex min-h-10 items-center gap-2 text-sm">
                                        <input
                                            type="checkbox"
                                            name="labels"
                                            value={label.id}
                                            defaultChecked={task?.labels.includes(label.id)}
                                            className="size-4 accent-(--primary)"
                                        />
                                        <span aria-hidden="true" style={{ backgroundColor: label.color }} className="size-2.5 rounded-full" />
                                        {label.name}
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                    )}
                    <FormError error={save.error} fields={["title", "assignee", "due_date", ...(canHaveParent ? ["parent"] : [])]} />
                    <div className="flex flex-wrap justify-end gap-3">
                        <button type="button" className="btn" onClick={onClose}>
                            Annuler
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={save.isPending}>
                            {task ? "Enregistrer" : "Créer la tâche"}
                        </button>
                    </div>
                </form>
            )}
        </Dialog>
    );
}
