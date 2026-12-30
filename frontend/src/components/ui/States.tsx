import type { ReactNode } from "react";
import { ApiError } from "../../services/api";
import Icon from "./Icon";

export function Loading() {
    return (
        <div role="status" className="animate-pulse motion-reduce:animate-none">
            <span className="sr-only">Chargement…</span>
            {["w-2/3", "w-1/2", "w-3/5"].map((width) => (
                <div key={width} className="flex items-center gap-3 border-b py-3">
                    <div className="size-12 shrink-0 rounded-button bg-subtle" />
                    <div className="flex-1">
                        <div className={`h-3.5 rounded-md bg-subtle ${width}`} />
                        <div className="mt-2.5 h-3 w-1/3 rounded-md bg-subtle" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export function EmptyState({ title, message, children }: { title?: string; message: string; children?: ReactNode }) {
    return (
        <div className="flex flex-col items-center px-4 py-12 text-center">
            {title && <h2 className="mb-1 text-lg font-bold">{title}</h2>}
            <p className="text-muted">{message}</p>
            {children && <div className="mt-4">{children}</div>}
        </div>
    );
}

const canRetry = (error: Error) => !(error instanceof ApiError) || error.status >= 500;

export function ErrorState({ error, onRetry }: { error: Error; onRetry: () => void }) {
    return (
        <div role="alert" className="flex flex-col items-center gap-4 px-4 py-12 text-center">
            <p>{error.message}</p>
            {canRetry(error) && (
                <button type="button" className="btn" onClick={onRetry}>
                    Réessayer
                </button>
            )}
        </div>
    );
}

export function InlineError({ query }: { query: { error: Error | null; refetch: () => unknown } }) {
    if (!query.error) return null;
    return (
        <p role="alert" className="flex flex-wrap items-center gap-x-3 text-sm text-alert">
            <span><Icon name="triangle-exclamation" /> {query.error.message}</span>
            <button type="button" className="link" onClick={() => void query.refetch()}>Réessayer</button>
        </p>
    );
}
