import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { ReactNode } from "react";
import type { Task, TaskStatus } from "../../types";
import { STATUS_LABELS } from "../../utils/labels";
import StatusMark from "../ui/StatusMark";

interface Props {
    status: TaskStatus;
    tasks: Task[];
    count: number;
    isCollapsed?: boolean;
    onToggle?: () => void;
    renderTask: (task: Task) => ReactNode;
    children?: ReactNode;
}

export default function BoardColumn({ status, tasks, count, isCollapsed, onToggle, renderTask, children }: Props) {
    const { setNodeRef, isOver } = useDroppable({ id: status });

    return (
        <section
            ref={setNodeRef}
            aria-label={STATUS_LABELS[status]}
            className={`min-h-80 rounded-card bg-subtle p-2.5 ${isCollapsed ? "w-32" : "min-w-56 flex-1"} ${
                isOver ? "outline-2 outline-accent outline-dashed" : ""
            } shrink-0`}
        >
            <header className="mb-2.5 flex items-center gap-2 px-1 text-sm font-bold">
                <StatusMark status={status} />
                <h2>{STATUS_LABELS[status]}</h2>
                <span className="ml-auto font-semibold text-muted">{count}</span>
            </header>
            {onToggle && (
                <button type="button" id={`toggle-${status}`} onClick={onToggle} aria-expanded={!isCollapsed} className="link mb-2.5 px-1 text-[13px]">
                    {isCollapsed ? "Afficher" : "Replier"}
                </button>
            )}
            {!isCollapsed && (
                <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
                    <ul className="flex flex-col gap-2">{tasks.map(renderTask)}</ul>
                    {tasks.length === 0 && <p className="px-1 py-3 text-[13px] text-muted">Aucune tâche</p>}
                </SortableContext>
            )}
            {children}
        </section>
    );
}
