import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "../components/ui/Icon";
import { attachToasts, ToastContext, toastHost, type ToastKind } from "./toast";

const DURATION = 4000;
const MAX_TOASTS = 3;

interface Toast {
    id: number;
    message: string;
    kind: ToastKind;
}

function trim(toasts: Toast[]) {
    if (toasts.length <= MAX_TOASTS) return toasts;
    const removed = toasts.find((toast) => toast.kind === "success") ?? toasts[0];
    return toasts.filter((toast) => toast !== removed);
}

function ToastCard({ toast, onClose }: { toast: Toast; onClose: (id: number) => void }) {
    const [isPaused, setIsPaused] = useState(false);
    const isError = toast.kind === "error";

    useEffect(() => {
        if (isError || isPaused) return;
        const timer = setTimeout(() => onClose(toast.id), DURATION);
        return () => clearTimeout(timer);
    }, [isError, isPaused, onClose, toast.id]);

    return (
        <div
            role={isError ? "alert" : "status"}
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocus={() => setIsPaused(true)}
            onBlur={() => setIsPaused(false)}
            className={`toast ${isError ? "border-alert" : ""}`}
        >
            <Icon
                name={isError ? "triangle-exclamation" : "circle-check"}
                className={`mt-1.5 text-lg ${isError ? "text-alert" : "text-done"}`}
            />
            <p className="flex-1 py-1 wrap-break-word">{toast.message}</p>
            <button type="button" aria-label="Fermer" onClick={() => onClose(toast.id)} className="grid size-8 place-items-center rounded-button hover:bg-subtle">
                <Icon name="xmark" />
            </button>
        </div>
    );
}

export default function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const lastId = useRef(0);

    useEffect(attachToasts, []);

    const notify = useCallback((message: string, kind: ToastKind = "success") => {
        lastId.current += 1;
        const toast = { id: lastId.current, message, kind };
        setToasts((current) => trim([...current.filter((item) => item.message !== message), toast]));
    }, []);

    const close = useCallback(
        (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)),
        [],
    );

    return (
        <ToastContext value={notify}>
            {children}
            {createPortal(
                toasts.map((toast) => <ToastCard key={toast.id} toast={toast} onClose={close} />),
                toastHost,
            )}
        </ToastContext>
    );
}
