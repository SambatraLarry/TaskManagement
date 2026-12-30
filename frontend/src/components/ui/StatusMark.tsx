import type { TaskStatus } from "../../types";

const PROGRESS: Record<TaskStatus, string> = {
    todo: "0%",
    in_progress: "50%",
    in_review: "75%",
    done: "100%",
    cancelled: "0%",
};

export default function StatusMark({ status }: { status: TaskStatus }) {
    const color = { done: "var(--done)", cancelled: "var(--foreground-secondary)" }[status as string] ?? "var(--primary)";
    return (
        <span
            aria-hidden="true"
            style={{ borderColor: color, borderStyle: status === "cancelled" ? "dashed" : "solid" }}
            className="size-4 shrink-0 rounded-full border-2 p-0.5"
        >
            <span
                style={{ background: `conic-gradient(${color} ${PROGRESS[status]}, transparent 0)` }}
                className="block size-full rounded-full"
            />
        </span>
    );
}
