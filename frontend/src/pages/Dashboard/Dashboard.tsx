import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { LateLabel } from "../../components/tasks/DueDate";
import DueTile from "../../components/tasks/DueTile";
import PriorityFlag from "../../components/tasks/PriorityFlag";
import Avatar from "../../components/ui/Avatar";
import { TaskRef } from "../../components/ui/ColorTag";
import { EmptyState, ErrorState, Loading } from "../../components/ui/States";
import { useCurrentUser } from "../../contexts/auth";
import { useDashboard, useProjects, useTasks } from "../../hooks/queries";
import { usePageTitle } from "../../hooks/usePageTitle";
import type { Project, Task, TaskStatus } from "../../types";
import { isoDay, today } from "../../utils/dates";
import { STATUS_LABELS, STATUSES } from "../../utils/labels";

const VISIBLE_ROWS = 8;
const OPEN_STATUSES: TaskStatus[] = ["todo", "in_progress", "in_review"];

const STATUS_COLORS: Record<TaskStatus, string> = {
    todo: "var(--status-todo)",
    in_progress: "var(--status-progress)",
    in_review: "var(--status-review)",
    done: "var(--done)",
    cancelled: "var(--foreground-secondary)",
};

interface SectionProps {
    title: string;
    tasks: Task[];
    projects: Map<number, Project>;
    children?: ReactNode;
}

function TaskSection({ title, tasks, projects, children }: SectionProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const shown = isExpanded ? tasks : tasks.slice(0, VISIBLE_ROWS);
    return (
        <section>
            <h2 className="mb-1 font-bold">{title}</h2>
            {tasks.length === 0 && children}
            <ul className="divide-y">
                {shown.map((task) => (
                    <li key={task.id} className="flex items-center gap-3 py-3 text-sm">
                        <DueTile task={task} />
                        <div className="min-w-0 flex-1">
                            <Link to={`/projects/${task.project}/tasks/${task.id}`} state={{ from: "/dashboard" }} className="font-semibold wrap-break-word hover:underline">
                                {task.title}
                            </Link>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-3">
                                <TaskRef color={projects.get(task.project)!.color}>{task.reference}</TaskRef>
                                <LateLabel task={task} />
                                {task.priority === "urgent" && <PriorityFlag priority="urgent" />}
                            </p>
                        </div>
                        {task.assignee_detail ? <Avatar user={task.assignee_detail} /> : <span className="text-muted">Personne</span>}
                    </li>
                ))}
            </ul>
            {tasks.length > VISIBLE_ROWS && (
                <button type="button" className="btn mt-2" onClick={() => setIsExpanded(!isExpanded)}>
                    {isExpanded ? "Réduire" : `Afficher les ${tasks.length - VISIBLE_ROWS} autres`}
                </button>
            )}
        </section>
    );
}

export default function Dashboard() {
    usePageTitle("Vue d'ensemble");
    const user = useCurrentUser();
    const dashboard = useDashboard();
    const projects = useProjects({ status: "active", page_size: 100 });
    const late = useTasks({ overdue: true, ordering: "due_date", page_size: 100 });
    const upcoming = useTasks({
        assignee: "me",
        status: OPEN_STATUSES,
        due_after: today(),
        due_before: isoDay(7),
        ordering: "due_date",
        page_size: 100,
    });
    const mine = useTasks({ assignee: "me", status: OPEN_STATUSES, ordering: "-due_date", page_size: 100 });

    const queries = [dashboard, projects, late, upcoming, mine];
    const error = queries.find((query) => query.error)?.error;
    if (error) {
        const retry = () => queries.forEach((query) => void query.refetch());
        return <div className="page"><ErrorState error={error} onRetry={retry} /></div>;
    }
    if (!dashboard.data || !projects.data || !late.data || !upcoming.data || !mine.data) {
        return <div className="page"><Loading /></div>;
    }

    // Comme les compteurs du backend, les listes ignorent les projets archivés.
    const activeProjects = new Map(projects.data.results.map((project) => [project.id, project]));
    const inActiveProject = (task: Task) => activeProjects.has(task.project);
    const lateTasks = late.data.results.filter(inActiveProject);
    const undated = mine.data.results.filter((task) => task.due_date === null && inActiveProject(task));

    const { tasks_by_status } = dashboard.data;
    const total = Object.values(tasks_by_status).reduce((sum, count) => sum + count, 0);
    const count = `${lateTasks.length}${late.data.next === null ? "" : "+"}`;
    const greeting = user.first_name ? `Bonjour ${user.first_name}` : "Bonjour";
    const summary = { 0: "aucune tâche en retard", 1: "1 tâche en retard" }[lateTasks.length] ?? `${count} tâches en retard`;

    return (
        <div className="page">
            <h1 className="page-title mb-8">{greeting}, {summary}</h1>
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <div className="flex flex-col gap-8">
                    {lateTasks.length > 0 && <TaskSection title="En retard" tasks={lateTasks} projects={activeProjects} />}
                    <TaskSection title="Mes tâches à rendre sous 7 jours" tasks={upcoming.data.results.filter(inActiveProject)} projects={activeProjects}>
                        <EmptyState message="Rien à rendre cette semaine.">
                            <Link to="/projects" className="btn">Voir les projets</Link>
                        </EmptyState>
                    </TaskSection>
                </div>
                <div className="flex flex-col gap-8">
                    <section>
                        <h2 className="mb-2 font-bold">Mes tâches par statut</h2>
                        {total === 0 ? (
                            <p className="text-sm text-muted">Aucune tâche ne vous est assignée.</p>
                        ) : (
                            <>
                                <div aria-hidden="true" className="flex h-5 gap-0.5">
                                    {STATUSES.filter((status) => tasks_by_status[status] > 0).map((status) => (
                                        <span key={status} style={{ flex: tasks_by_status[status], backgroundColor: STATUS_COLORS[status] }} className="rounded-sm" />
                                    ))}
                                </div>
                                <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                                    {STATUSES.map((status) => (
                                        <div key={status} className="flex items-center gap-1.5">
                                            <span aria-hidden="true" style={{ backgroundColor: STATUS_COLORS[status] }} className="size-2.5 rounded-xs" />
                                            <dt className="text-muted">{STATUS_LABELS[status]}</dt>
                                            <dd className="font-bold">{tasks_by_status[status]}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </>
                        )}
                    </section>
                    {undated.length > 0 && <TaskSection title="Mes tâches sans échéance" tasks={undated} projects={activeProjects} />}
                </div>
            </div>
        </div>
    );
}
