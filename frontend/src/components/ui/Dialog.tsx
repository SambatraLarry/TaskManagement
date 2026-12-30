import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { attachToasts } from "../../contexts/toast";
import ConfirmDialog from "./ConfirmDialog";

interface Props {
    title: string;
    onClose: () => void;
    startsDirty?: boolean;
    children: ReactNode;
}

export default function Dialog({ title, onClose, startsDirty = false, children }: Props) {
    const ref = useRef<HTMLDialogElement>(null);
    const isDirty = useRef(startsDirty);
    const [isLeaving, setIsLeaving] = useState(false);
    const titleId = useId();

    useEffect(() => {
        const dialog = ref.current;
        dialog?.showModal();
        attachToasts();
        return () => {
            dialog?.close();
            attachToasts();
        };
    }, []);

    return (
        <dialog
            ref={ref}
            aria-labelledby={titleId}
            onInput={() => {
                isDirty.current = true;
            }}
            onCancel={(event) => {
                // Un champ fichier émet aussi « cancel », qui remonte jusqu'ici.
                if (event.target !== event.currentTarget) return;
                event.preventDefault();
                if (isDirty.current) setIsLeaving(true);
                else onClose();
            }}
            onClose={(event) => {
                // Le navigateur peut forcer la fermeture après deux Échap de suite.
                if (event.target === event.currentTarget && !event.currentTarget.open) onClose();
            }}
            className="m-auto max-h-[92dvh] w-[calc(100%-32px)] max-w-xl overflow-y-auto rounded-2xl border bg-surface p-6 text-foreground shadow-2xl backdrop:bg-[#0b0c24]/60"
        >
            <h2 id={titleId} className="mb-4 text-lg font-bold">
                {title}
            </h2>
            {children}
            {isLeaving && (
                <ConfirmDialog
                    title="Abandonner la saisie ?"
                    message="Ce que vous avez saisi sera perdu."
                    confirmLabel="Abandonner"
                    cancelLabel="Continuer la saisie"
                    isPending={false}
                    onConfirm={onClose}
                    onClose={() => setIsLeaving(false)}
                />
            )}
        </dialog>
    );
}
