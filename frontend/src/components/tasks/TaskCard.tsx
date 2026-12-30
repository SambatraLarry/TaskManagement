import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Task } from "../../types";
import Avatar from "../ui/Avatar";
import { LabelChip, TaskRef } from "../ui/ColorTag";
import Icon from "../ui/Icon";
import DueDate from "./DueDate";
import PriorityFlag from "./PriorityFlag";

interface Props {
    task: Task;
    color: string;
    onOpen?: () => void;
}

export function TaskCardContent({ task, color, onOpen }: Props) {
    return (
        <>
            <button type="button" onClick={onOpen} className="w-full pr-6 text-left leading-snug font-semibold wrap-break-word">
                {task.title}
            </button>
            <div className="mt-1.5 flex flex-wrap gap-x-3 text-[13px]">
                <DueDate task={task} />
                {task.priority === "urgent" && <PriorityFlag priority="urgent" />}
            </div>
            <div className="mt-1.5 flex min-h-7 flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted">
                <TaskRef color={color}>{task.reference}</TaskRef>
                {task.labels_detail.map((label) => <LabelChip key={label.id} {...label} />)}
                {task.subtasks_count > 0 && (
                    <span title="Sous-tâches" className="whitespace-nowrap">
                        <Icon name="list-check" /> {task.subtasks_count}
                        <span className="sr-only"> {task.subtasks_count > 1 ? "sous-tâches" : "sous-tâche"}</span>
                    </span>
                )}
                {task.comments_count > 0 && (
                    <span title="Commentaires" className="whitespace-nowrap">
                        <Icon name="comment" /> {task.comments_count}
                        <span className="sr-only"> {task.comments_count > 1 ? "commentaires" : "commentaire"}</span>
                    </span>
                )}
                {task.assignee_detail && <span className="ml-auto"><Avatar user={task.assignee_detail} /></span>}
            </div>
        </>
    );
}

export default function TaskCard({ task, color, onOpen, canDrag }: Props & { canDrag: boolean }) {
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
        useSortable({ id: task.id, disabled: { draggable: !canDrag, droppable: false } });

    return (
        <li
            ref={setNodeRef}
            {...(canDrag ? listeners : {})}
            style={{ transform: CSS.Translate.toString(transform), transition }}
            className={`relative rounded-lg border bg-surface p-3 text-sm ${canDrag ? "cursor-grab" : ""} ${
                isDragging ? "opacity-40" : ""
            }`}
        >
            <TaskCardContent task={task} color={color} onOpen={onOpen} />
            {canDrag && (
                <button
                    type="button"
                    ref={setActivatorNodeRef}
                    {...attributes}
                    id={`move-${task.id}`}
                    aria-label={`Déplacer ${task.reference}`}
                    className="absolute top-1.5 right-1 cursor-grab rounded-sm p-1.5 text-muted"
                >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                        <path d="M4 2h2v2H4zM8 2h2v2H8zM4 6h2v2H4zM8 6h2v2H8zM4 10h2v2H4zM8 10h2v2H8z" />
                    </svg>
                </button>
            )}
        </li>
    );
}
