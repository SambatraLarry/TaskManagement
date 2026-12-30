import { useState, type FormEvent } from "react";
import { useComments } from "../../hooks/queries";
import { useApiMutation } from "../../hooks/useApiMutation";
import * as api from "../../services/api";
import { hasRole, type Access } from "../../services/permissions";
import type { Comment } from "../../types";
import { timeAgo } from "../../utils/dates";
import Avatar from "../ui/Avatar";
import ConfirmDialog from "../ui/ConfirmDialog";
import { InlineError } from "../ui/States";
import { nameOf } from "../../utils/labels";

interface Props {
    taskId: number;
    access: Access;
    canContribute: boolean;
}

function readContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return String(new FormData(event.currentTarget).get("content")).trim();
}

export default function Comments({ taskId, access, canContribute }: Props) {
    const comments = useComments(taskId);
    const { data } = comments;
    const [editedId, setEditedId] = useState<number | null>(null);
    const [removed, setRemoved] = useState<Comment | null>(null);
    const add = useApiMutation(api.createComment, { success: "Commentaire publié" });
    const update = useApiMutation(api.updateComment, { success: "Commentaire modifié" });
    const remove = useApiMutation(api.deleteComment, { success: "Commentaire supprimé" });

    return (
        <section>
            <h3 className="mb-2 font-semibold">Commentaires</h3>
            <InlineError query={comments} />
            {data?.count === 0 && <p className="text-sm text-muted">Aucun commentaire.</p>}
            <ul className="flex flex-col gap-4">
                {data?.results.map((comment) => {
                    const isAuthor = comment.author?.id === access.userId;
                    return (
                        <li key={comment.id} className="flex gap-3 text-sm">
                            {comment.author && <Avatar user={comment.author} />}
                            <div className="min-w-0 flex-1">
                                <p>
                                    <span className="font-medium">{nameOf(comment.author)}</span>{" "}
                                    <span className="text-muted">
                                        {timeAgo(comment.created_at)}
                                        {comment.is_edited && ", modifié"}
                                    </span>
                                </p>
                                {editedId === comment.id ? (
                                    <form
                                        className="mt-1.5 flex flex-col gap-2"
                                        onSubmit={(event) => {
                                            const content = readContent(event);
                                            if (!content) return;
                                            update.mutate(
                                                { task: taskId, id: comment.id, content },
                                                { onSuccess: () => setEditedId(null) },
                                            );
                                        }}
                                    >
                                        <textarea name="content" required rows={3} aria-label="Modifier le commentaire" defaultValue={comment.content} className="field" />
                                        <div className="flex gap-2">
                                            <button type="submit" className="btn btn-primary" disabled={update.isPending}>Enregistrer</button>
                                            <button type="button" className="btn" onClick={() => setEditedId(null)}>Annuler</button>
                                        </div>
                                    </form>
                                ) : (
                                    <p className="whitespace-pre-line wrap-break-word">{comment.content}</p>
                                )}
                                {canContribute && editedId !== comment.id && (
                                    <div className="mt-1 flex gap-4 text-[13px]">
                                        {isAuthor && <button type="button" className="link" onClick={() => setEditedId(comment.id)}>Modifier</button>}
                                        {(isAuthor || hasRole(access, "manager")) && (
                                            <button type="button" className="link" onClick={() => setRemoved(comment)}>Supprimer</button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ul>
            {canContribute && (
                <form
                    className="mt-4 flex flex-col items-start gap-2"
                    onSubmit={(event) => {
                        const form = event.currentTarget;
                        const content = readContent(event);
                        if (content) add.mutate({ task: taskId, content }, { onSuccess: () => form.reset() });
                    }}
                >
                    <textarea name="content" required rows={3} aria-label="Votre commentaire" placeholder="Votre commentaire" className="field" />
                    <button type="submit" className="btn btn-primary" disabled={add.isPending}>Publier</button>
                </form>
            )}
            {removed && (
                <ConfirmDialog
                    title="Supprimer ce commentaire ?"
                    message="Il sera supprimé définitivement."
                    confirmLabel="Supprimer"
                    isPending={remove.isPending}
                    onConfirm={() => remove.mutate({ task: taskId, id: removed.id }, { onSuccess: () => setRemoved(null) })}
                    onClose={() => setRemoved(null)}
                />
            )}
        </section>
    );
}
