import { useEffect, useRef, type FormEvent } from "react";
import { useApiMutation } from "../../hooks/useApiMutation";
import { useAssigneeOptions } from "../../hooks/useAssigneeOptions";
import * as api from "../../services/api";
import type { Access } from "../../services/permissions";
import type { TaskInput, TaskPriority, TaskStatus } from "../../types";
import { nameOf, PRIORITIES, PRIORITY_LABELS } from "../../utils/labels";
import Field from "../ui/Field";
import Icon from "../ui/Icon";

interface Props {
    projectId: number;
    access: Access;
    status: TaskStatus;
    onClose: () => void;
    onExpand: (values: Partial<TaskInput>) => void;
}

function readForm(form: HTMLFormElement) {
    const data = new FormData(form);
    return {
        title: String(data.get("title")).trim(),
        due_date: String(data.get("due_date")) || null,
        priority: data.get("priority") as TaskPriority,
        assignee: Number(data.get("assignee")) || null,
    };
}

export default function QuickAdd({ projectId, access, status, onClose, onExpand }: Props) {
    const form = useRef<HTMLFormElement>(null);
    const title = useRef<HTMLInputElement>(null);
    const { options } = useAssigneeOptions(projectId, access, null);
    const create = useApiMutation(api.createTask, { success: "Tâche créée" });

    useEffect(() => title.current?.focus(), []);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const values = readForm(event.currentTarget);
        if (!values.title) return;
        create.mutate(
            {
                ...values,
                project: projectId,
                status,
                description: "",
                type: "task",
                parent: null,
                labels: [],
                start_date: null,
                estimated_hours: null,
            },
            {
                onSuccess: () => {
                    form.current?.reset();
                    title.current?.focus();
                },
            },
        );
    };

    return (
        <form
            ref={form}
            onSubmit={handleSubmit}
            onKeyDown={(event) => {
                if (event.key === "Escape" && !title.current?.value) onClose();
            }}
            className="mt-2 flex flex-col gap-2.5 rounded-card border bg-surface p-3"
        >
            <input ref={title} name="title" required maxLength={255} aria-label="Titre de la nouvelle tâche" placeholder="Nouvelle tâche" className="field" />
            <Field label="Échéance">
                <input type="date" name="due_date" className="field" />
            </Field>
            <Field label="Priorité">
                <select name="priority" defaultValue="medium" className="field">
                    {PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>
                    ))}
                </select>
            </Field>
            <Field label="Assignée à">
                <select name="assignee" className="field">
                    <option value="">Personne</option>
                    {options.map((user) => (
                        <option key={user.id} value={user.id}>{nameOf(user)}</option>
                    ))}
                </select>
            </Field>
            <button type="submit" className="btn btn-primary" disabled={create.isPending}>
                <Icon name="plus" /> Ajouter la tâche
            </button>
            <div className="flex justify-between gap-2 text-sm">
                <button type="button" className="link min-h-8" onClick={() => form.current && onExpand({ ...readForm(form.current), status })}>
                    Tous les champs
                </button>
                <button type="button" className="link min-h-8" onClick={onClose}>Fermer</button>
            </div>
        </form>
    );
}
