import type { Task } from "../../types";
import { parseDate } from "../../utils/dates";
import { isOverdue } from "../../utils/labels";

export default function DueTile({ task }: { task: Pick<Task, "due_date" | "status"> }) {
    if (!task.due_date) {
        return (
            <span className="grid h-12 w-12 shrink-0 place-content-center rounded-button border-[1.5px] border-dashed text-center text-xs leading-tight font-semibold text-muted">
                Sans date
            </span>
        );
    }
    const date = parseDate(task.due_date);
    return (
        <time
            dateTime={task.due_date}
            className={`grid h-12 w-12 shrink-0 place-content-center justify-items-center rounded-button leading-none ${
                isOverdue(task) ? "bg-alert text-on-alert" : "bg-subtle"
            }`}
        >
            <span className="text-lg leading-none font-extrabold tabular-nums">{date.getDate()}</span>
            <span className="mt-0.5 text-xs leading-none font-semibold">
                {date.toLocaleDateString("fr-FR", { month: "short" })}
            </span>
        </time>
    );
}
