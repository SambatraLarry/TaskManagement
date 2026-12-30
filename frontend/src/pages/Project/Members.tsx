import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Avatar from "../../components/ui/Avatar";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Dialog from "../../components/ui/Dialog";
import Field from "../../components/ui/Field";
import FormError from "../../components/ui/FormError";
import Pagination from "../../components/ui/Pagination";
import SearchInput from "../../components/ui/SearchInput";
import { EmptyState, ErrorState, Loading } from "../../components/ui/States";
import { useMembers, useUsers } from "../../hooks/queries";
import { fieldErrors, useApiMutation } from "../../hooks/useApiMutation";
import { useFilters } from "../../hooks/useFilters";
import { useProjectContext } from "../../hooks/useProjectContext";
import * as api from "../../services/api";
import { manageableRoles } from "../../services/permissions";
import type { Membership, Role } from "../../types";
import { nameOf, ROLE_LABELS } from "../../utils/labels";

function AddMember({ projectId, roles, onClose }: { projectId: number; roles: Role[]; onClose: () => void }) {
    const users = useUsers({ is_active: true, page_size: 100 });
    const members = useMembers(projectId, { page_size: 100 });
    const add = useApiMutation(api.addMember, { success: "Membre ajouté", showsFieldErrors: true });
    const errors = fieldErrors(add.error);
    const memberIds = members.data?.results.map(({ user }) => user) ?? [];
    const candidates = users.data?.results.filter((user) => !memberIds.includes(user.id)) ?? [];

    if (!users.data || !members.data) return null;
    return (
        <Dialog title="Ajouter un membre" onClose={onClose}>
            <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    add.mutate(
                        { project: projectId, user: Number(data.get("user")), role: data.get("role") as Role },
                        { onSuccess: onClose },
                    );
                }}
            >
                <Field label="Utilisateur" error={errors.user} hint={candidates.length === 0 ? "Tous les utilisateurs sont déjà membres." : undefined}>
                    <select name="user" required defaultValue="" className="field">
                        <option value="" disabled>Choisir</option>
                        {candidates.map((user) => <option key={user.id} value={user.id}>{user.full_name || user.email}</option>)}
                    </select>
                </Field>
                <Field label="Rôle" error={errors.role}>
                    <select name="role" defaultValue="member" className="field">
                        {roles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                    </select>
                </Field>
                <FormError error={add.error} fields={["user", "role"]} />
                <div className="flex flex-wrap justify-end gap-3">
                    <button type="button" className="btn" onClick={onClose}>Annuler</button>
                    <button type="submit" className="btn btn-primary" disabled={add.isPending}>Ajouter</button>
                </div>
            </form>
        </Dialog>
    );
}

type Action = { kind: "remove" | "demote"; member: Membership } | { kind: "leave" } | { kind: "add" };

export default function Members() {
    const { project, access, isArchived } = useProjectContext();
    const navigate = useNavigate();
    const filters = useFilters();
    const [action, setAction] = useState<Action | null>(null);
    const { data, error, refetch } = useMembers(project.id, {
        search: filters.get("search"),
        role: (filters.get("role") as Role) || undefined,
        page: filters.page,
    });
    const update = useApiMutation(api.updateMember, { success: "Rôle modifié" });
    const remove = useApiMutation(api.removeMember, { success: "Membre retiré" });
    const leave = useApiMutation(api.leaveProject, { success: "Vous avez quitté le projet" });

    const roles = isArchived ? [] : manageableRoles(access);
    const close = () => setAction(null);

    const changeRole = (member: Membership, role: Role) => {
        if (role === "viewer") setAction({ kind: "demote", member });
        else update.mutate({ project: project.id, id: member.id, role });
    };

    return (
        <>
            <div className="mb-4 flex flex-wrap gap-3">
                <SearchInput label="Rechercher un membre" defaultValue={filters.get("search")} onSearch={(value) => filters.setFilter("search", value)} />
                <select aria-label="Rôle" value={filters.get("role")} onChange={(event) => filters.setFilter("role", event.target.value)} className="field w-auto">
                    <option value="">Tous les rôles</option>
                    {(Object.keys(ROLE_LABELS) as Role[]).map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                </select>
                {roles.length > 0 && (
                    <button type="button" className="btn btn-primary" onClick={() => setAction({ kind: "add" })}>Ajouter un membre</button>
                )}
            </div>
            {error ? (
                <ErrorState error={error} onRetry={() => void refetch()} />
            ) : !data ? (
                <Loading />
            ) : data.count === 0 ? (
                <EmptyState message="Aucun membre ne correspond à ces filtres." />
            ) : (
                <ul className="divide-y border-y">
                    {data.results.map((member) => (
                        <li key={member.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
                            <Avatar user={member.user_detail} size={36} />
                            <div className="min-w-44 flex-1">
                                <p className="font-medium">
                                    {nameOf(member.user_detail)}
                                    {member.user === access.userId && <span className="font-normal text-muted"> (vous)</span>}
                                </p>
                                <p className="text-muted">{member.user_detail.job_title || member.user_detail.email}</p>
                            </div>
                            {roles.includes(member.role) ? (
                                <>
                                    <select
                                        aria-label={`Rôle de ${nameOf(member.user_detail)}`}
                                        value={member.role}
                                        disabled={update.isPending}
                                        onChange={(event) => changeRole(member, event.target.value as Role)}
                                        className="field w-auto"
                                    >
                                        {roles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                                    </select>
                                    <button type="button" className="btn btn-danger" onClick={() => setAction({ kind: "remove", member })}>Retirer</button>
                                </>
                            ) : (
                                <span className="text-muted">{ROLE_LABELS[member.role]}</span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            <Pagination page={filters.page} count={data?.count ?? 0} onChange={(page) => filters.setFilter("page", String(page))} />
            {access.role === "owner" && (
                <p className="mt-6 text-sm text-muted">Pour quitter le projet, transférez d'abord la propriété dans les paramètres.</p>
            )}
            {access.role && access.role !== "owner" && (
                <button type="button" className="btn btn-danger mt-6" onClick={() => setAction({ kind: "leave" })}>Quitter le projet</button>
            )}

            {action?.kind === "add" && <AddMember projectId={project.id} roles={roles} onClose={close} />}
            {action?.kind === "remove" && (
                <ConfirmDialog
                    title={`Retirer ${nameOf(action.member.user_detail)} ?`}
                    message="Cette personne perdra l'accès au projet et ses tâches seront désassignées."
                    confirmLabel="Retirer"
                    isPending={remove.isPending}
                    onConfirm={() => remove.mutate({ project: project.id, id: action.member.id }, { onSuccess: close })}
                    onClose={close}
                />
            )}
            {action?.kind === "demote" && (
                <ConfirmDialog
                    title={`Passer ${nameOf(action.member.user_detail)} en lecteur ?`}
                    message="Un lecteur ne peut pas avoir de tâche : les siennes seront désassignées."
                    confirmLabel="Passer en lecteur"
                    isPending={update.isPending}
                    onConfirm={() => update.mutate({ project: project.id, id: action.member.id, role: "viewer" }, { onSuccess: close })}
                    onClose={close}
                />
            )}
            {action?.kind === "leave" && (
                <ConfirmDialog
                    title="Quitter le projet ?"
                    message="Vos tâches seront désassignées et vous n'aurez plus accès au projet."
                    confirmLabel="Quitter le projet"
                    isPending={leave.isPending}
                    onConfirm={() => leave.mutate(project.id, { onSuccess: () => void navigate("/projects") })}
                    onClose={close}
                />
            )}
        </>
    );
}
