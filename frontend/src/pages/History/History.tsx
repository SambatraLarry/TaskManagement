import { Link, useLocation } from "react-router-dom";
import Avatar from "../../components/ui/Avatar";
import { TaskRef } from "../../components/ui/ColorTag";
import Pagination from "../../components/ui/Pagination";
import { EmptyState, ErrorState, Loading } from "../../components/ui/States";
import { useActivity, useProjects, useUsers } from "../../hooks/queries";
import { useFilters } from "../../hooks/useFilters";
import { usePageTitle } from "../../hooks/usePageTitle";
import type { ActivityAction } from "../../types";
import { formatDateTime, timeAgo } from "../../utils/dates";
import { ACTION_LABELS, ACTIONS, describeActivity, nameOf } from "../../utils/labels";

export default function History() {
    usePageTitle("Historique");
    const { pathname, search } = useLocation();
    const filters = useFilters();
    const projects = useProjects({ page_size: 100 });
    const users = useUsers({ page_size: 100 });
    const { data, error, refetch } = useActivity({
        project: Number(filters.get("project")) || undefined,
        actor: Number(filters.get("actor")) || undefined,
        action: (filters.get("action") as ActivityAction) || undefined,
        page: filters.page,
    });

    return (
        <div className="page">
            <h1 className="page-title mb-5">Historique</h1>
            <div className="mb-4 flex flex-wrap gap-3">
                <select aria-label="Projet" value={filters.get("project")} onChange={(event) => filters.setFilter("project", event.target.value)} className="field w-auto max-w-full">
                    <option value="">Tous les projets</option>
                    {projects.data?.results.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                </select>
                <select aria-label="Personne" value={filters.get("actor")} onChange={(event) => filters.setFilter("actor", event.target.value)} className="field w-auto max-w-full">
                    <option value="">Toutes les personnes</option>
                    {users.data?.results.map((user) => <option key={user.id} value={user.id}>{user.full_name || user.email}</option>)}
                </select>
                <select aria-label="Action" value={filters.get("action")} onChange={(event) => filters.setFilter("action", event.target.value)} className="field w-auto max-w-full">
                    <option value="">Toutes les actions</option>
                    {ACTIONS.map((action) => <option key={action} value={action}>{ACTION_LABELS[action]}</option>)}
                </select>
            </div>
            {error ? (
                <ErrorState error={error} onRetry={() => void refetch()} />
            ) : !data ? (
                <Loading />
            ) : data.count === 0 ? (
                <EmptyState message={filters.isEmpty ? "Les changements faits sur vos tâches apparaîtront ici." : "Aucune activité ne correspond à ces filtres."} />
            ) : (
                <ul className="divide-y border-y">
                    {data.results.map((activity) => (
                        <li key={activity.id} className="flex gap-3 py-3 text-sm">
                            {activity.actor && <Avatar user={activity.actor} size={32} />}
                            <div className="min-w-0 flex-1">
                                <p className="wrap-break-word">
                                    <span className="font-medium">{nameOf(activity.actor)}</span>{" "}
                                    {describeActivity(activity)}
                                </p>
                                <p className="mt-1 flex flex-wrap items-center gap-x-3">
                                    <TaskRef color={activity.task.color}>{activity.task.reference}</TaskRef>
                                    <Link to={`/projects/${activity.task.project}/tasks/${activity.task.id}`} state={{ from: pathname + search }} className="link">
                                        {activity.task.title}
                                    </Link>
                                </p>
                            </div>
                            <time dateTime={activity.created_at} title={formatDateTime(activity.created_at)} className="shrink-0 text-muted">
                                {timeAgo(activity.created_at)}
                            </time>
                        </li>
                    ))}
                </ul>
            )}
            <Pagination page={filters.page} count={data?.count ?? 0} onChange={(page) => filters.setFilter("page", String(page))} />
        </div>
    );
}