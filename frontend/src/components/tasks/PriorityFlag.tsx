import type { TaskPriority } from "../../types";
import { PRIORITY_LABELS } from "../../utils/labels";
import Icon from "../ui/Icon";

export default function PriorityFlag({ priority }: { priority: TaskPriority }) {
    if (priority !== "urgent") return <>{PRIORITY_LABELS[priority]}</>;
    return (
        <span className="font-bold whitespace-nowrap text-alert">
            <Icon name="flag" /> {PRIORITY_LABELS.urgent}
        </span>
    );
}
