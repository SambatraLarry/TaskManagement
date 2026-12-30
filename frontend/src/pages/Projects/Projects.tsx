import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ProjectFields from "../../components/projects/ProjectFields";
import Dialog from "../../components/ui/Dialog";
import FormError from "../../components/ui/FormError";
import Icon from "../../components/ui/Icon";
import Pagination from "../../components/ui/Pagination";
import SearchInput from "../../components/ui/SearchInput";
import { EmptyState, ErrorState, Loading } from "../../components/ui/States";
import { useProjects } from "../../hooks/queries";
import { fieldErrors, useApiMutation } from "../../hooks/useApiMutation";
import { useFilters } from "../../hooks/useFilters";
import { usePageTitle } from "../../hooks/usePageTitle";
import * as api from "../../services/api";
import type { ProjectStatus } from "../../types";
import { onColor } from "../../utils/colors";
import { ROLE_LABELS } from "../../utils/labels";
import { readProject } from "../../utils/readProject";

function CreateProject({ onClose }: { onClose: () => void }) {
    const navigate = useNavigate();
    const create = useApiMutation(api.createProject, { success: "Projet créé", showsFieldErrors: true });

    return (
        <Dialog title="Nouveau projet" onClose={onClose}>
            <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    create.mutate(readProject(event.currentTarget), {
                        onSuccess: (project) => void navigate(`/projects/${project.id}/board`),
                    });
                }}
            >
                <ProjectFields errors={fieldErrors(create.error)} />
                <FormError error={create.error} fields={["name", "key", "end_date"]} />
                <div className="flex flex-wrap justify-end gap-3">
                    <button type="button" className="btn" onClick={onClose}>Annuler</button>
                    <button type="submit" className="btn btn-primary" disabled={create.isPending}>
                        Créer le projet
                    </button>
                </div>
            </form>
        </Dialog>
    );
}

export default function Projects() {
    usePageTitle("Projets");
    const filters = useFilters();
    const [isCreating, setIsCreating] = useState(false);
    const { data, error, refetch } = useProjects({
        search: filters.get("search"),
        status: (filters.get("status") as ProjectStatus) || undefined,
        ordering: filters.get("ordering") || "name",
        page: filters.page,
    });

    return (
        <div className="page">
            <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h1 className="page-title">Projets</h1>
                <button type="button" className="btn btn-primary" onClick={() => setIsCreating(true)}>
                    <Icon name="plus" /> Créer un projet
                </button>
            </header>
            <div className="mb-4 flex flex-wrap gap-3">
                <SearchInput
                    label="Rechercher par nom, clé ou description"
                    defaultValue={filters.get("search")}
                    onSearch={(value) => filters.setFilter("search", value)}
                />
                <select
                    aria-label="Statut"
                    value={filters.get("status")}
                    onChange={(event) => filters.setFilter("status", event.target.value)}
                    className="field w-auto"
                >
                    <option value="">Tous</option>
                    <option value="active">Actifs</option>
                    <option value="archived">Archivés</option>
                </select>
                <select
                    aria-label="Tri"
                    value={filters.get("ordering")}
                    onChange={(event) => filters.setFilter("ordering", event.target.value)}
                    className="field w-auto"
                >
                    <option value="">Par nom</option>
                    <option value="-updated_at">Modifiés récemment</option>
                </select>
            </div>
            {error ? (
                <ErrorState error={error} onRetry={() => void refetch()} />
            ) : !data ? (
                <Loading />
            ) : data.count === 0 ? (
                filters.isEmpty ? (
                    <EmptyState title="Créez votre premier projet" message="Il regroupera vos tâches, votre équipe et vos échéances.">
                        <button type="button" className="btn btn-primary" onClick={() => setIsCreating(true)}>
                            <Icon name="plus" /> Créer un projet
                        </button>
                    </EmptyState>
                ) : (
                    <EmptyState message="Aucun projet ne correspond à ces filtres." />
                )
            ) : (
                <ul className="divide-y border-y">
                    {data.results.map((project) => (
                        <li key={project.id} className="relative flex items-center gap-4 py-4 text-sm hover:bg-subtle/50">
                            <span
                                aria-hidden="true"
                                style={{ backgroundColor: project.color, color: onColor(project.color) }}
                                className="grid size-14 shrink-0 place-items-center rounded-card font-extrabold"
                            >
                                {project.key.slice(0, 4)}
                            </span>
                            <div className="min-w-0 flex-1">
                                <Link to={`/projects/${project.id}/board`} className="text-base font-bold wrap-break-word after:absolute after:inset-0">
                                    {project.name}
                                </Link>
                                <p className="text-muted">
                                    {project.key}, {project.my_role ? ROLE_LABELS[project.my_role].toLowerCase() : "accès administrateur"}, {project.members_count} {project.members_count > 1 ? "membres" : "membre"}
                                </p>
                                {project.description && <p className="line-clamp-2 text-muted">{project.description}</p>}
                            </div>
                            {project.status === "archived" ? (
                                <span className="font-semibold text-muted">Archivé</span>
                            ) : (
                                <span className="shrink-0 text-right">
                                    <span className="block text-xl leading-tight font-bold">{project.open_tasks_count}</span>
                                    <span className="text-muted">{project.open_tasks_count > 1 ? "tâches ouvertes" : "tâche ouverte"}</span>
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            <Pagination page={filters.page} count={data?.count ?? 0} onChange={(page) => filters.setFilter("page", String(page))} />
            {isCreating && <CreateProject onClose={() => setIsCreating(false)} />}
        </div>
    );
}
