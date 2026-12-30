import type { ReactNode } from "react";

interface Props {
    label: string;
    error?: string;
    hint?: string;
    children: ReactNode;
}

export default function Field({ label, error, hint, children }: Props) {
    return (
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
            {label}
            {children}
            {hint && !error && <span className="font-normal text-muted">{hint}</span>}
            {error && (
                <span role="alert" className="font-normal text-alert">
                    {error}
                </span>
            )}
        </label>
    );
}
