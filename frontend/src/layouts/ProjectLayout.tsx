import { Link, NavLink, Outlet, useLocation, useParams } from "react-router-dom";
import { ErrorState, Loading } from "../components/ui/States";
import { useCurrentUser } from "../contexts/auth";
import { useProject } from "../hooks/queries";
import { usePageTitle } from "../hooks/usePageTitle";
import type { ProjectContext } from "../hooks/useProjectContext";
import { ROLE_LABELS } from "../utils/labels";

const TABS = [
    { to: "board", label: "Tableau" },
    { to: "list", label: "Liste" },
    { to: "calendar", label: "Calendrier" },
    { to: "members", label: "Membres" },
    { to: "settings", label: "Paramètres" },
];

export default function ProjectLayout() {
    const { projectId } = useParams();
    const { pathname } = useLocation();
    const user = useCurrentUser();
    const { data: project, error, refetch } = useProject(Number(projectId));

    const isTaskOpen = pathname.includes("/tasks/");
    const tab = TABS.find(({ to }) => pathname.endsWith(`/${to}`));
    usePageTitle(project && !isTaskOpen ? `${tab?.label ?? "Projet"}, ${project.name}` : undefined);

    if (error) {
        return (
            <div className="page">
                <ErrorState error={error} onRetry={() => void refetch()} />
                <p className="text-center">
                    <Link to="/projects" className="link">Voir mes projets</Link>
                </p>
            </div>
        );
    }
    if (!project) return <div className="page"><Loading /></div>;

    const context: ProjectContext = {
        project,
        access: { userId: user.id, isStaff: user.is_staff, role: project.my_role },
        isArchived: project.status === "archived",
    };

    return (
        <div style={{ borderTop: `4px solid ${project.color}` }}>
            <div className="page">
                {context.isArchived && (
                    <p className="mb-4 rounded-button bg-subtle px-4 py-2.5 text-sm">
                        Projet archivé : lecture seule.
                    </p>
                )}
                <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h1 className="page-title">{project.name}</h1>
                    <span className="text-sm text-muted">
                        {project.my_role ? ROLE_LABELS[project.my_role] : "Accès administrateur"}
                    </span>
                </header>
                <nav aria-label="Vues du projet" className="mt-3 mb-6 flex gap-1 overflow-x-auto border-b">
                    {TABS.map(({ to, label }) => (
                        <NavLink
                            key={to}
                            to={`/projects/${project.id}/${to}`}
                            style={({ isActive }) => ({
                                borderColor:
                                    isActive || (isTaskOpen && to === "board") ? project.color : "transparent",
                            })}
                            className={({ isActive }) =>
                                `shrink-0 border-b-3 px-3 py-2.5 text-sm font-medium ${
                                    isActive || (isTaskOpen && to === "board") ? "" : "text-muted hover:text-foreground"
                                }`
                            }
                        >
                            {label}
                        </NavLink>
                    ))}
                </nav>
                <Outlet context={context} />
            </div>
        </div>
    );
}
