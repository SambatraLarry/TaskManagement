import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Attachments from "../../components/tasks/Attachments";
import Comments from "../../components/tasks/Comments";
import DueDate, { LateLabel } from "../../components/tasks/DueDate";
import TaskForm from "../../components/tasks/TaskForm";
import { LabelChip, TaskRef } from "../../components/ui/ColorTag";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Field from "../../components/ui/Field";
import { ErrorState, InlineError, Loading } from "../../components/ui/States";
import { useTask, useTaskActivity, useTasks } from "../../hooks/queries";
import { useApiMutation } from "../../hooks/useApiMutation";
import { useAssigneeOptions } from "../../hooks/useAssigneeOptions";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useProjectContext } from "../../hooks/useProjectContext";
import * as api from "../../services/api";
import { canDeleteTask, canEditTask, hasRole } from "../../services/permissions";
import type { Task, TaskPriority, TaskStatus } from "../../types";
import { formatDate, timeAgo } from "../../utils/dates";
import {
    describeActivity,
    nameOf,
    PRIORITIES,
    PRIORITY_LABELS,
    STATUS_LABELS,
    STATUSES,
    TYPE_LABELS,
} from "../../utils/labels";

function TaskActivity({ taskId }: { taskId: number }) {
    const activities = useTaskActivity(taskId);
    return (
        <section>
            <h3 className="mb-2 font-semibold">Activité</h3>
            <InlineError query={activities} />
            <ul className="flex flex-col gap-2 text-sm">
                {activities.data?.results.map((activity) => (
                    <li key={activity.id} className="wrap-break-word">
                        <span className="font-medium">{nameOf(activity.actor)}</span>{" "}
                        {describeActivity(activity)}{" "}
                        <span className="text-muted">{timeAgo(activity.created_at)}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function TaskDetail({ task, onClose }: { task: Task; onClose: () => void }) {
    const { project, access, isArchived } = useProjectContext();
    const { state } = useLocation();
    const [dialog, setDialog] = useState<"edit" | "subtask" | "delete" | null>(null);
    const subtasks = useTasks({ project: project.id, parent: String(task.id), page_size: 100 });
    const parent = useTasks({ project: project.id, parent: "none", page_size: 100, ordering: "-number" });
    const assignee = useAssigneeOptions(project.id, access, task.assignee_detail);
    const update = useApiMutation(api.updateTask, { success: "Tâche enregistrée" });
    const remove = useApiMutation(api.deleteTask, { success: "Tâche supprimée" });

    const canEdit = !isArchived && canEditTask(access, task);
    const canDelete = !isArchived && canDeleteTask(access, task);
    const canContribute = !isArchived && hasRole(access, "member");
    const parentTask = parent.data?.results.find((item) => item.id === task.parent);

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h2 className="text-xl leading-snug font-semibold wrap-break-word">{task.title}</h2>
                {task.parent && (
                    <p className="mt-1 text-sm text-muted">
                        Sous-tâche de{" "}
                        <Link to={`/projects/${project.id}/tasks/${task.parent}`} state={state} className="link">
                            {parentTask ? `${parentTask.reference} ${parentTask.title}` : "la tâche parente"}
                        </Link>
                    </p>
                )}
            </div>
            {!canEdit && (
                <p className="rounded-button bg-subtle px-4 py-2.5 text-sm">
                    Vous pouvez lire cette tâche, pas la modifier.
                </p>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Field label="Statut">
                    <select
                        value={task.status}
                        disabled={!canEdit || update.isPending}
                        onChange={(event) => update.mutate({ id: task.id, status: event.target.value as TaskStatus })}
                        className="field"
                    >
                        {STATUSES.map((status) => (
                            <option key={status} value={status}>{STATUS_LABELS[status]}</option>
                        ))}
                    </select>
                </Field>
                <Field label="Priorité">
                    <select
                        value={task.priority}
                        disabled={!canEdit || update.isPending}
                        onChange={(event) => update.mutate({ id: task.id, priority: event.target.value as TaskPriority })}
                        className="field"
                    >
                        {PRIORITIES.map((priority) => (
                            <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>
                        ))}
                    </select>
                </Field>
                <Field label="Assignée à">
                    <select
                        value={task.assignee ?? ""}
                        disabled={!canEdit || assignee.isLocked || update.isPending}
                        onChange={(event) => update.mutate({ id: task.id, assignee: Number(event.target.value) || null })}
                        className="field"
                    >
                        <option value="">Personne</option>
                        {assignee.options.map((user) => (
                            <option key={user.id} value={user.id}>{nameOf(user)}</option>
                        ))}
                    </select>
                </Field>
            </div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-sm">
                <dt className="text-muted">Type</dt>
                <dd>{TYPE_LABELS[task.type]}</dd>
                {task.start_date && (
                    <>
                        <dt className="text-muted">Début</dt>
                        <dd>{formatDate(task.start_date, true)}</dd>
                    </>
                )}
                <dt className="text-muted">Échéance</dt>
                <dd className="flex flex-wrap gap-x-3">
                    {task.due_date ? formatDate(task.due_date, true) : <DueDate task={task} />}
                    <LateLabel task={task} />
                </dd>
                {task.estimated_hours && (
                    <>
                        <dt className="text-muted">Estimation</dt>
                        <dd>{Number(task.estimated_hours).toLocaleString("fr-FR")} h</dd>
                    </>
                )}
                <dt className="text-muted">Créée par</dt>
                <dd>{nameOf(task.reporter)}</dd>
                {task.labels_detail.length > 0 && (
                    <>
                        <dt className="text-muted">Étiquettes</dt>
                        <dd className="flex flex-wrap gap-1.5">
                            {task.labels_detail.map((label) => <LabelChip key={label.id} {...label} />)}
                        </dd>
                    </>
                )}
            </dl>
            {task.description && <p className="text-sm whitespace-pre-line wrap-break-word">{task.description}</p>}
            {(canEdit || canDelete) && (
                <div className="flex flex-wrap gap-3">
                    {canEdit && <button type="button" className="btn" onClick={() => setDialog("edit")}>Modifier</button>}
                    {canDelete && <button type="button" className="btn btn-danger" onClick={() => setDialog("delete")}>Supprimer</button>}
                </div>
            )}
            {!task.parent && (
                <section>
                    <h3 className="mb-1 font-semibold">Sous-tâches</h3>
                    <InlineError query={subtasks} />
                    {subtasks.data?.count === 0 && <p className="text-sm text-muted">Aucune sous-tâche.</p>}
                    <ul className="divide-y">
                        {subtasks.data?.results.map((subtask) => (
                            <li key={subtask.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                                <TaskRef color={project.color}>{subtask.reference}</TaskRef>
                                <Link to={`/projects/${project.id}/tasks/${subtask.id}`} state={state} className="link min-w-32 flex-1">
                                    {subtask.title}
                                </Link>
                                <span className="text-muted">{STATUS_LABELS[subtask.status]}</span>
                            </li>
                        ))}
                    </ul>
                    {canContribute && (
                        <button type="button" className="btn mt-2" onClick={() => setDialog("subtask")}>
                            Ajouter une sous-tâche
                        </button>
                    )}
                </section>
            )}
            <Attachments taskId={task.id} access={access} canContribute={canContribute} />
            <Comments taskId={task.id} access={access} canContribute={canContribute} />
            <TaskActivity taskId={task.id} />

            {dialog === "edit" && <TaskForm project={project} access={access} task={task} onClose={() => setDialog(null)} />}
            {dialog === "subtask" && <TaskForm project={project} access={access} parent={task} onClose={() => setDialog(null)} />}
            {dialog === "delete" && (
                <ConfirmDialog
                    title={`Supprimer ${task.reference} ?`}
                    message={
                        task.subtasks_count > 0
                            ? `La tâche et ses sous-tâches (${task.subtasks_count}) seront supprimées définitivement.`
                            : "La tâche sera supprimée définitivement."
                    }
                    confirmLabel="Supprimer"
                    isPending={remove.isPending}
                    onConfirm={() => remove.mutate(task.id, { onSuccess: onClose })}
                    onClose={() => setDialog(null)}
                />
            )}
        </div>
    );
}

export default function TaskPanel() {
    const { taskId } = useParams();
    const { project } = useProjectContext();
    const { state } = useLocation();
    const navigate = useNavigate();
    const panel = useRef<HTMLElement>(null);
    const { data, error, refetch } = useTask(Number(taskId));
    const task = data?.project === project.id ? data : undefined;

    usePageTitle(task && `${task.reference} ${task.title}`);

    const close = () => void navigate(state?.from ?? `/projects/${project.id}/board`);

    useEffect(() => {
        panel.current?.focus();
    }, [taskId]);

    return (
        <aside
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-label={task ? `Tâche ${task.reference}` : "Détail de la tâche"}
            onKeyDown={(event) => {
                const target = event.target as HTMLElement;
                const isWriting = target instanceof HTMLTextAreaElement && target.value !== "";
                if (event.key === "Escape" && !isWriting && !target.closest("dialog")) close();
            }}
            className="fixed inset-y-0 right-0 z-30 w-full max-w-[520px] overflow-y-auto border-l bg-surface p-5 shadow-2xl outline-none sm:p-6"
        >
            <header className="mb-4 flex items-center justify-between gap-3">
                {task ? <TaskRef color={project.color}>{task.reference}</TaskRef> : <span />}
                <button type="button" className="btn" onClick={close}>Fermer</button>
            </header>
            {error ? (
                <ErrorState error={error} onRetry={() => void refetch()} />
            ) : data && !task ? (
                <p className="py-10 text-center text-muted">Cette tâche n'appartient pas à ce projet.</p>
            ) : !task ? (
                <Loading />
            ) : (
                <TaskDetail key={task.id} task={task} onClose={close} />
            )}
        </aside>
    );
}
