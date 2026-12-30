import { useState } from "react";
import { useToast } from "../../contexts/toast";
import { useAttachments } from "../../hooks/queries";
import { useApiMutation } from "../../hooks/useApiMutation";
import * as api from "../../services/api";
import { hasRole, type Access } from "../../services/permissions";
import type { Attachment } from "../../types";
import { formatSize } from "../../utils/labels";
import ConfirmDialog from "../ui/ConfirmDialog";
import { InlineError } from "../ui/States";

interface Props {
    taskId: number;
    access: Access;
    canContribute: boolean;
}

export default function Attachments({ taskId, access, canContribute }: Props) {
    const attachments = useAttachments(taskId);
    const { data } = attachments;
    const notify = useToast();
    const [removed, setRemoved] = useState<Attachment | null>(null);
    const add = useApiMutation(api.createAttachment, { success: "Fichier ajouté" });
    const remove = useApiMutation(api.deleteAttachment, { success: "Fichier supprimé" });

    const upload = (file: File | undefined) => {
        if (!file) return;
        if (file.size > api.MAX_ATTACHMENT_SIZE) return notify("Fichier trop volumineux (max 10 Mo).", "error");
        add.mutate({ task: taskId, file });
    };

    return (
        <section>
            <h3 className="mb-1 font-semibold">Pièces jointes</h3>
            <InlineError query={attachments} />
            {data?.count === 0 && <p className="text-sm text-muted">Aucun fichier.</p>}
            <ul className="divide-y">
                {data?.results.map((attachment) => (
                    <li key={attachment.id} className="flex flex-wrap items-center gap-x-3 py-2.5 text-sm">
                        <a href={attachment.file} download={attachment.original_name} className="link min-w-32 flex-1 break-all">
                            {attachment.original_name}
                        </a>
                        <span className="text-muted">{formatSize(attachment.size)}</span>
                        {canContribute && (attachment.uploaded_by?.id === access.userId || hasRole(access, "manager")) && (
                            <button type="button" className="link text-alert" onClick={() => setRemoved(attachment)}>
                                Supprimer
                            </button>
                        )}
                    </li>
                ))}
            </ul>
            {canContribute && (
                <label className="btn mt-2 cursor-pointer focus-within:outline-2 focus-within:outline-accent">
                    {add.isPending ? "Envoi…" : "Joindre un fichier"}
                    <input
                        type="file"
                        className="sr-only"
                        disabled={add.isPending}
                        onChange={(event) => {
                            upload(event.target.files?.[0]);
                            event.target.value = "";
                        }}
                    />
                </label>
            )}
            {removed && (
                <ConfirmDialog
                    title="Supprimer ce fichier ?"
                    message={`${removed.original_name} sera supprimé définitivement.`}
                    confirmLabel="Supprimer"
                    isPending={remove.isPending}
                    onConfirm={() => remove.mutate({ task: taskId, id: removed.id }, { onSuccess: () => setRemoved(null) })}
                    onClose={() => setRemoved(null)}
                />
            )}
        </section>
    );
}
