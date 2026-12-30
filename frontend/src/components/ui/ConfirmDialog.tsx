import Dialog from "./Dialog";

interface Props {
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel?: string;
    isPending: boolean;
    onConfirm: () => void;
    onClose: () => void;
}

export default function ConfirmDialog({ title, message, confirmLabel, cancelLabel = "Annuler", isPending, onConfirm, onClose }: Props) {
    return (
        <Dialog title={title} onClose={onClose}>
            <p className="text-muted">{message}</p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button type="button" className="btn" onClick={onClose}>
                    {cancelLabel}
                </button>
                <button type="button" className="btn btn-danger" disabled={isPending} onClick={onConfirm}>
                    {confirmLabel}
                </button>
            </div>
        </Dialog>
    );
}
