import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LateLabel } from "../../components/tasks/DueDate";
import DueTile from "../../components/tasks/DueTile";
import PriorityFlag from "../../components/tasks/PriorityFlag";
import TaskForm from "../../components/tasks/TaskForm";
import { LabelChip, TaskRef } from "../../components/ui/ColorTag";
import Pagination from "../../components/ui/Pagination";
import SearchInput from "../../components/ui/SearchInput";
import { EmptyState, ErrorState, Loading } from "../../components/ui/States";
import { useLabels, useMembers, useTasks } from "../../hooks/queries";
import { useFilters } from "../../hooks/useFilters";
import { useProjectContext } from "../../hooks/useProjectContext";
import { hasRole } from "../../services/permissions";
import type { TaskPriority, TaskStatus, TaskType } from "../../types";
import {
    nameOf,
    PRIORITIES,
    PRIORITY_LABELS,
    STATUS_LABELS,
    STATUSES,
    TYPE_LABELS,
    TYPES,
} from "../../utils/labels";

interface MultiFilterProps {
    label: string;
    options: { value: string; label: string }[];
    selected: string[];
    onChange: (values: string[]) => void;
}

function MultiFilter({ label, options, selected, onChange }: MultiFilterProps) {
    return (
        <details name="task-filter" className="relative">
            <summary className="btn cursor-pointer list-none" aria-label={label}>
                {label}
                {selected.length > 0 && <span className="font-semibold text-accent">{selected.length}</span>}
            </summary>
            <div className="absolute z-20 mt-1 w-52 rounded-card border bg-surface p-2 shadow-lg">
                {options.map((option) => (
                    <label key={option.value} className="flex min-h-10 cursor-pointer items-center gap-2.5 px-2 text-sm">
                        <input
                            type="checkbox"
                            className="size-4 accent-(--primary)"
                            checked={selected.includes(option.value)}
                            onChange={(event) =>
                                onChange(
                                    event.target.checked
                                        ? [...selected, option.value]
                                        : selected.filter((value) => value !== option.value),
                                )
                            }
                        />
                        {option.label}
                    </label>
                ))}
            </div>
        </details>
    );
}

const toOptions = <T extends string>(values: T[], labels: Record<T, string>) =>
    values.map((value) => ({ value, label: labels[value] }));

export default function TaskList() {
    const { project, access, isArchived } = useProjectContext();
    const { pathname, search } = useLocation();
    const filters = useFilters();
    const [isCreating, setIsCreating] = useState(false);
    const [searchKey, setSearchKey] = useState(0);
    const labels = useLabels(project.id);
    const members = useMembers(project.id, { page_size: 100 });
    const { data, error, refetch } = useTasks({
        project: project.id,
        search: filters.get("search"),
        status: filters.getAll("status") as TaskStatus[],
        priority: filters.getAll("priority") as TaskPriority[],
        type: filters.getAll("type") as TaskType[],
        assignee: filters.get("assignee") || undefined,
        label: Number(filters.get("label")) || undefined,
        ordering: filters.get("ordering") || "-number",
        page: filters.page,
    });

    const clearFilters = () => {
        filters.clear();
        setSearchKey(searchKey + 1);
    };

    return (
        <>
            <div className="mb-3 flex flex-wrap gap-3">
                <SearchInput
                    key={searchKey}
                    label="Rechercher dans le titre ou la description"
                    defaultValue={filters.get("search")}
                    onSearch={(value) => filters.setFilter("search", value)}
                />
                {!isArchived && hasRole(access, "member") && (
                    <button type="button" className="btn btn-primary" onClick={() => setIsCreating(true)}>
                        Créer une tâche
                    </button>
                )}
            </div>
            <div className="mb-4 flex flex-wrap gap-3">
                <MultiFilter label="Statut" options={toOptions(STATUSES, STATUS_LABELS)} selected={filters.getAll("status")} onChange={(values) => filters.setFilter("status", values)} />
                <MultiFilter label="Priorité" options={toOptions(PRIORITIES, PRIORITY_LABELS)} selected={filters.getAll("priority")} onChange={(values) => filters.setFilter("priority", values)} />
                <MultiFilter label="Type" options={toOptions(TYPES, TYPE_LABELS)} selected={filters.getAll("type")} onChange={(values) => filters.setFilter("type", values)} />
                <select aria-label="Assignée à" value={filters.get("assignee")} onChange={(event) => filters.setFilter("assignee", event.target.value)} className="field w-auto max-w-full">
                    <option value="">Tous les assignés</option>
                    <option value="me">Moi</option>
                    <option value="none">Personne</option>
                    {members.data?.results
                        .filter(({ user, role }) => role !== "viewer" && user !== access.userId)
                        .map(({ user, user_detail }) => <option key={user} value={user}>{nameOf(user_detail)}</option>)}
                </select>
                <select aria-label="Étiquette" value={filters.get("label")} onChange={(event) => filters.setFilter("label", event.target.value)} className="field w-auto max-w-full">
                    <option value="">Toutes les étiquettes</option>
                    {labels.data?.results.map((label) => <option key={label.id} value={label.id}>{label.name}</option>)}
                </select>
                <select aria-label="Tri" value={filters.get("ordering")} onChange={(event) => filters.setFilter("ordering", event.target.value)} className="field w-auto max-w-full">
                    <option value="">Plus récentes</option>
                    <option value="due_date">Échéance proche</option>
                    <option value="-priority">Priorité haute</option>
                </select>
                {!filters.isEmpty && (
                    <button type="button" className="btn" onClick={clearFilters}>Effacer les filtres</button>
                )}
            </div>
            {error ? (
                <ErrorState error={error} onRetry={() => void refetch()} />
            ) : !data ? (
                <Loading />
            ) : data.count === 0 ? (
                filters.isEmpty ? (
                    <EmptyState title="Ce projet n'a pas encore de tâche" message="Ajoutez la première pour lancer le travail.">
                        {!isArchived && hasRole(access, "member") && (
                            <button type="button" className="btn btn-primary" onClick={() => setIsCreating(true)}>Créer une tâche</button>
                        )}
                    </EmptyState>
                ) : (
                    <EmptyState message="Aucune tâche ne correspond à ces filtres." />
                )
            ) : (
                <>
                    <p className="mb-2 text-sm text-muted">{data.count} {data.count > 1 ? "tâches" : "tâche"}</p>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[820px] text-left text-sm">
                            <thead className="border-b text-muted">
                                <tr>
                                    {["Échéance", "Tâche", "Type", "Statut", "Priorité", "Assignée à"].map((title) => (
                                        <th key={title} scope="col" className="py-2 pr-4 font-medium">{title}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {data.results.map((task) => (
                                    <tr key={task.id}>
                                        <td className="w-16 py-3 pr-4"><DueTile task={task} /></td>
                                        <td className="max-w-sm py-3 pr-4">
                                            <Link to={`/projects/${project.id}/tasks/${task.id}`} state={{ from: pathname + search }} className="font-semibold hover:underline">
                                                {task.title}
                                            </Link>
                                            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                                                <TaskRef color={project.color}>{task.reference}</TaskRef>
                                                <LateLabel task={task} />
                                                {task.labels_detail.map((label) => <LabelChip key={label.id} {...label} />)}
                                            </span>
                                        </td>
                                        <td className="py-3 pr-4">{TYPE_LABELS[task.type]}</td>
                                        <td className="py-3 pr-4 whitespace-nowrap">{STATUS_LABELS[task.status]}</td>
                                        <td className="py-3 pr-4"><PriorityFlag priority={task.priority} /></td>
                                        <td className="py-3 pr-4 whitespace-nowrap">{task.assignee_detail ? nameOf(task.assignee_detail) : <span className="text-muted">Personne</span>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Pagination page={filters.page} count={data.count} onChange={(page) => filters.setFilter("page", String(page))} />
                </>
            )}
            {isCreating && <TaskForm project={project} access={access} onClose={() => setIsCreating(false)} />}
        </>
    );
}
