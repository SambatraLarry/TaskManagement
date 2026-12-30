import { useState } from "react";
import Avatar from "../../components/ui/Avatar";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Dialog from "../../components/ui/Dialog";
import Field from "../../components/ui/Field";
import FormError from "../../components/ui/FormError";
import PasswordInput from "../../components/ui/PasswordInput";
import Pagination from "../../components/ui/Pagination";
import SearchInput from "../../components/ui/SearchInput";
import { EmptyState, ErrorState, Loading } from "../../components/ui/States";
import { useCurrentUser } from "../../contexts/auth";
import { useUsers } from "../../hooks/queries";
import { fieldErrors, useApiMutation } from "../../hooks/useApiMutation";
import { useFilters } from "../../hooks/useFilters";
import { usePageTitle } from "../../hooks/usePageTitle";
import * as api from "../../services/api";
import type { User, UserInput } from "../../types";

function UserForm({ user, onClose }: { user?: User; onClose: () => void }) {
    const currentUser = useCurrentUser();
    const isSelf = user?.id === currentUser.id;
    const save = useApiMutation(
        (input: UserInput) => (user ? api.updateUser({ id: user.id, ...input }) : api.createUser(input)),
        { success: user ? "Compte enregistré" : "Compte créé", showsFieldErrors: true },
    );
    const errors = fieldErrors(save.error);

    return (
        <Dialog title={user ? `Modifier ${user.full_name || user.email}` : "Nouveau compte"} onClose={onClose}>
            <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    const text = (name: string) => String(data.get(name) ?? "").trim();
                    save.mutate(
                        {
                            email: text("email"),
                            first_name: text("first_name"),
                            last_name: text("last_name"),
                            job_title: text("job_title"),
                            is_staff: isSelf || data.has("is_staff"),
                            is_active: user?.is_active ?? true,
                            password: String(data.get("password")) || undefined,
                        },
                        { onSuccess: onClose },
                    );
                }}
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Prénom"><input name="first_name" maxLength={150} defaultValue={user?.first_name} className="field" /></Field>
                    <Field label="Nom"><input name="last_name" maxLength={150} defaultValue={user?.last_name} className="field" /></Field>
                </div>
                <Field label="Email" error={errors.email}>
                    <input type="email" name="email" required defaultValue={user?.email} className="field" />
                </Field>
                <Field label="Poste"><input name="job_title" maxLength={100} defaultValue={user?.job_title} className="field" /></Field>
                <Field label={user ? "Nouveau mot de passe" : "Mot de passe initial"} error={errors.password} hint={user ? "Laissez vide pour ne pas le changer." : "8 caractères minimum."}>
                    <PasswordInput name="password" aria-label={user ? "Nouveau mot de passe" : "Mot de passe initial"} autoComplete="new-password" required={!user} />
                </Field>
                <label className="flex min-h-10 items-center gap-2.5 text-sm">
                    <input type="checkbox" name="is_staff" defaultChecked={user?.is_staff} disabled={isSelf} className="size-4 accent-(--primary)" />
                    Administrateur : accès à tous les projets et comptes
                </label>
                <FormError error={save.error} fields={["email", "password"]} />
                <div className="flex flex-wrap justify-end gap-3">
                    <button type="button" className="btn" onClick={onClose}>Annuler</button>
                    <button type="submit" className="btn btn-primary" disabled={save.isPending}>
                        {user ? "Enregistrer" : "Créer le compte"}
                    </button>
                </div>
            </form>
        </Dialog>
    );
}

export default function Users() {
    usePageTitle("Utilisateurs");
    const currentUser = useCurrentUser();
    const isAdmin = currentUser.is_staff;
    const filters = useFilters();
    const [edited, setEdited] = useState<User | "new" | null>(null);
    const [deactivated, setDeactivated] = useState<User | null>(null);
    const status = filters.get("status");
    const { data, error, refetch } = useUsers({
        search: filters.get("search"),
        is_active: status ? status === "active" : undefined,
        page: filters.page,
    });
    const deactivate = useApiMutation(api.deactivateUser, { success: "Compte désactivé" });
    const reactivate = useApiMutation(api.updateUser, { success: "Compte réactivé" });

    return (
        <div className="page">
            <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h1 className="page-title">Utilisateurs</h1>
                {isAdmin && <button type="button" className="btn btn-primary" onClick={() => setEdited("new")}>Créer un compte</button>}
            </header>
            <div className="mb-4 flex flex-wrap gap-3">
                <SearchInput label="Rechercher par nom ou email" defaultValue={filters.get("search")} onSearch={(value) => filters.setFilter("search", value)} />
                {isAdmin && (
                    <select aria-label="Statut du compte" value={status} onChange={(event) => filters.setFilter("status", event.target.value)} className="field w-auto">
                        <option value="">Tous les comptes</option>
                        <option value="active">Actifs</option>
                        <option value="inactive">Désactivés</option>
                    </select>
                )}
            </div>
            {error ? (
                <ErrorState error={error} onRetry={() => void refetch()} />
            ) : !data ? (
                <Loading />
            ) : data.count === 0 ? (
                <EmptyState message="Aucun utilisateur ne correspond à cette recherche." />
            ) : (
                <ul className="divide-y border-y">
                    {data.results.map((user) => (
                        <li key={user.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
                            <Avatar user={user} size={36} />
                            <div className="min-w-44 flex-1">
                                <p className="font-medium">
                                    {user.full_name || user.email}
                                    {user.id === currentUser.id && <span className="font-normal text-muted"> (vous)</span>}
                                </p>
                                <p className="break-all text-muted">{user.email}</p>
                            </div>
                            <span className="text-muted">{user.job_title}</span>
                            {isAdmin && (
                                <>
                                    {user.is_staff && <span className="font-medium">Administrateur</span>}
                                    {!user.is_active && <span className="text-alert">Désactivé</span>}
                                    <button type="button" className="btn" onClick={() => setEdited(user)}>Modifier</button>
                                    {!user.is_active ? (
                                        <button type="button" className="btn" disabled={reactivate.isPending} onClick={() => reactivate.mutate({ id: user.id, is_active: true })}>Réactiver</button>
                                    ) : (
                                        user.id !== currentUser.id && (
                                            <button type="button" className="btn btn-danger" onClick={() => setDeactivated(user)}>Désactiver</button>
                                        )
                                    )}
                                </>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            <Pagination page={filters.page} count={data?.count ?? 0} onChange={(page) => filters.setFilter("page", String(page))} />
            {edited && <UserForm user={edited === "new" ? undefined : edited} onClose={() => setEdited(null)} />}
            {deactivated && (
                <ConfirmDialog
                    title={`Désactiver ${deactivated.full_name || deactivated.email} ?`}
                    message="Cette personne ne pourra plus se connecter. Ses tâches et commentaires sont conservés."
                    confirmLabel="Désactiver"
                    isPending={deactivate.isPending}
                    onConfirm={() => deactivate.mutate(deactivated.id, { onSuccess: () => setDeactivated(null) })}
                    onClose={() => setDeactivated(null)}
                />
            )}
        </div>
    );
}
