import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ProjectFields from "../../components/projects/ProjectFields";
import { LabelChip } from "../../components/ui/ColorTag";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Dialog from "../../components/ui/Dialog";
import Field from "../../components/ui/Field";
import FormError from "../../components/ui/FormError";
import { InlineError } from "../../components/ui/States";
import { useLabels, useMembers } from "../../hooks/queries";
import { fieldErrors, useApiMutation } from "../../hooks/useApiMutation";
import { useProjectContext } from "../../hooks/useProjectContext";
import * as api from "../../services/api";
import { hasRole } from "../../services/permissions";
import type { Label } from "../../types";
import { nameOf, ROLE_LABELS } from "../../utils/labels";
import { readProject } from "../../utils/readProject";

function LabelForm({ projectId, label, onClose }: { projectId: number; label?: Label; onClose: () => void }) {
    const save = useApiMutation(
        (input: { name: string; color: string }) =>
            label
                ? api.updateLabel({ project: projectId, id: label.id, ...input })
                : api.createLabel({ project: projectId, ...input }),
        { success: "Étiquette enregistrée", showsFieldErrors: true },
    );
    return (
        <Dialog title={label ? "Modifier l'étiquette" : "Nouvelle étiquette"} onClose={onClose}>
            <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    save.mutate(
                        { name: String(data.get("name")), color: String(data.get("color")) },
                        { onSuccess: onClose },
                    );
                }}
            >
                <Field label="Nom" error={fieldErrors(save.error).name}>
                    <input name="name" required maxLength={50} defaultValue={label?.name} className="field" />
                </Field>
                <Field label="Couleur">
                    <input type="color" name="color" defaultValue={label?.color ?? "#6B7280"} className="h-11 w-16 rounded-button border bg-surface p-1" />
                </Field>
                <FormError error={save.error} fields={["name"]} />
                <div className="flex flex-wrap justify-end gap-3">
                    <button type="button" className="btn" onClick={onClose}>Annuler</button>
                    <button type="submit" className="btn btn-primary" disabled={save.isPending}>Enregistrer</button>
                </div>
            </form>
        </Dialog>
    );
}

function Labels({ canManage }: { canManage: boolean }) {
    const { project } = useProjectContext();
    const labels = useLabels(project.id);
    const { data } = labels;
    const [edited, setEdited] = useState<Label | "new" | null>(null);
    const [removed, setRemoved] = useState<Label | null>(null);
    const remove = useApiMutation(api.deleteLabel, { success: "Étiquette supprimée" });

    return (
        <section>
            <h2 className="mb-2 font-semibold">Étiquettes</h2>
            <InlineError query={labels} />
            {data?.count === 0 && <p className="text-sm text-muted">Aucune étiquette.</p>}
            <ul className="divide-y">
                {data?.results.map((label) => (
                    <li key={label.id} className="flex items-center gap-4 py-2.5 text-sm">
                        <span className="flex-1"><LabelChip {...label} /></span>
                        {canManage && (
                            <>
                                <button type="button" className="link" onClick={() => setEdited(label)}>Modifier</button>
                                <button type="button" className="link text-alert" onClick={() => setRemoved(label)}>Supprimer</button>
                            </>
                        )}
                    </li>
                ))}
            </ul>
            {canManage && <button type="button" className="btn mt-3" onClick={() => setEdited("new")}>Ajouter une étiquette</button>}
            {edited && (
                <LabelForm projectId={project.id} label={edited === "new" ? undefined : edited} onClose={() => setEdited(null)} />
            )}
            {removed && (
                <ConfirmDialog
                    title={`Supprimer l'étiquette ${removed.name} ?`}
                    message="Elle sera retirée de toutes les tâches du projet."
                    confirmLabel="Supprimer"
                    isPending={remove.isPending}
                    onConfirm={() => remove.mutate({ project: project.id, id: removed.id }, { onSuccess: () => setRemoved(null) })}
                    onClose={() => setRemoved(null)}
                />
            )}
        </section>
    );
}

function TransferOwnership({ onClose }: { onClose: () => void }) {
    const { project } = useProjectContext();
    const members = useMembers(project.id, { page_size: 100 });
    const transfer = useApiMutation(api.transferOwnership, { success: "Propriété transférée", showsFieldErrors: true });
    const candidates = members.data?.results.filter(({ role }) => role !== "owner") ?? [];

    return (
        <Dialog title="Transférer la propriété" onClose={onClose}>
            <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    const user = Number(new FormData(event.currentTarget).get("user"));
                    transfer.mutate({ id: project.id, user }, { onSuccess: onClose });
                }}
            >
                <p className="text-sm text-muted">{nameOf(project.owner)} deviendra manager du projet.</p>
                <Field label="Nouveau propriétaire" error={fieldErrors(transfer.error).user} hint={candidates.length === 0 ? "Ajoutez d'abord un membre au projet." : undefined}>
                    <select name="user" required defaultValue="" className="field">
                        <option value="" disabled>Choisir un membre</option>
                        {candidates.map(({ user, user_detail, role }) => (
                            <option key={user} value={user}>{nameOf(user_detail)} ({ROLE_LABELS[role]})</option>
                        ))}
                    </select>
                </Field>
                <FormError error={transfer.error} fields={["user"]} />
                <div className="flex flex-wrap justify-end gap-3">
                    <button type="button" className="btn" onClick={onClose}>Annuler</button>
                    <button type="submit" className="btn btn-danger" disabled={transfer.isPending}>Transférer la propriété</button>
                </div>
            </form>
        </Dialog>
    );
}

export default function Settings() {
    const { project, access, isArchived } = useProjectContext();
    const navigate = useNavigate();
    const [dialog, setDialog] = useState<"transfer" | "archive" | "delete" | null>(null);
    const update = useApiMutation(api.updateProject, { success: "Projet enregistré", showsFieldErrors: true });
    const archive = useApiMutation(api.archiveProject, { success: "Projet archivé" });
    const unarchive = useApiMutation(api.unarchiveProject, { success: "Projet réactivé" });
    const remove = useApiMutation(api.deleteProject, { success: "Projet supprimé" });

    const canManage = !isArchived && hasRole(access, "manager");
    const isOwner = hasRole(access, "owner");
    const close = () => setDialog(null);

    return (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    update.mutate({ id: project.id, ...readProject(event.currentTarget) });
                }}
            >
                <h2 className="mb-3 font-semibold">Informations</h2>
                {!canManage && !isArchived && (
                    <p className="mb-4 rounded-button bg-subtle px-4 py-2.5 text-sm">
                        Seuls le propriétaire et les managers modifient ces réglages.
                    </p>
                )}
                <fieldset key={project.updated_at} disabled={!canManage} className="flex min-w-0 flex-col gap-4">
                    <ProjectFields project={project} errors={fieldErrors(update.error)} />
                    <FormError error={update.error} fields={["name", "key", "end_date"]} />
                    {canManage && (
                        <button type="submit" className="btn btn-primary self-start" disabled={update.isPending}>Enregistrer</button>
                    )}
                </fieldset>
            </form>
            <div className="flex flex-col gap-10">
                <Labels canManage={canManage} />
                {isOwner && (
                    <section>
                        <h2 className="mb-3 font-semibold">Propriété et archivage</h2>
                        <div className="flex flex-col items-start gap-3">
                            {isArchived ? (
                                <button type="button" className="btn" disabled={unarchive.isPending} onClick={() => unarchive.mutate(project.id)}>Réactiver le projet</button>
                            ) : (
                                <>
                                    <button type="button" className="btn" onClick={() => setDialog("transfer")}>Transférer la propriété</button>
                                    <button type="button" className="btn" onClick={() => setDialog("archive")}>Archiver le projet</button>
                                </>
                            )}
                            <button type="button" className="btn btn-danger" onClick={() => setDialog("delete")}>Supprimer le projet</button>
                        </div>
                    </section>
                )}
            </div>
            {dialog === "transfer" && <TransferOwnership onClose={close} />}
            {dialog === "archive" && (
                <ConfirmDialog
                    title="Archiver le projet ?"
                    message="Le projet passera en lecture seule. Vous pourrez le réactiver."
                    confirmLabel="Archiver le projet"
                    isPending={archive.isPending}
                    onConfirm={() => archive.mutate(project.id, { onSuccess: close })}
                    onClose={close}
                />
            )}
            {dialog === "delete" && (
                <ConfirmDialog
                    title={`Supprimer ${project.name} ?`}
                    message="Les tâches, commentaires et fichiers du projet seront supprimés définitivement."
                    confirmLabel="Supprimer le projet"
                    isPending={remove.isPending}
                    onConfirm={() => remove.mutate(project.id, { onSuccess: () => void navigate("/projects") })}
                    onClose={close}
                />
            )}
        </div>
    );
}
