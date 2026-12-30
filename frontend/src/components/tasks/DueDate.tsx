import type { Task } from "../../types";
import { formatDate, lateness } from "../../utils/dates";
import { isOverdue } from "../../utils/labels";
import Icon from "../ui/Icon";

type DatedTask = Pick<Task, "due_date" | "status">;

export function LateLabel({ task }: { task: DatedTask }) {
    if (!task.due_date || !isOverdue(task)) return null;
    return (
        <span className="font-semibold whitespace-nowrap text-alert" title={formatDate(task.due_date, true)}>
            <Icon name="triangle-exclamation" /> {lateness(task.due_date)}
        </span>
    );
}

export default function DueDate({ task }: { task: DatedTask }) {
    if (!task.due_date) return <span className="text-muted">Sans échéance</span>;
    if (isOverdue(task)) return <LateLabel task={task} />;
    return <span className="text-muted">{formatDate(task.due_date)}</span>;
}
