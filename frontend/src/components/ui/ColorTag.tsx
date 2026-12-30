import type { ReactNode } from "react";

export function TaskRef({ color, children }: { color: string; children: ReactNode }) {
    return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap">
            <span aria-hidden="true" style={{ backgroundColor: color }} className="size-2.5 rounded-xs" />
            {children}
        </span>
    );
}

export function LabelChip({ name, color }: { name: string; color: string }) {
    return (
        <span
            style={{ backgroundColor: `color-mix(in srgb, ${color} 20%, var(--surface))` }}
            className="inline-block rounded-full px-2 py-0.5 text-xs font-medium text-foreground"
        >
            {name}
        </span>
    );
}
