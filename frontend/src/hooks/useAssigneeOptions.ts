import { hasRole, type Access } from "../services/permissions";
import type { UserSummary } from "../types";
import { useMembers } from "./queries";

// Un simple membre ne peut assigner une tâche qu'à lui-même.
export function useAssigneeOptions(projectId: number, access: Access, current: UserSummary | null) {
    const members = useMembers(projectId, { page_size: 100 });
    const isManager = hasRole(access, "manager");

    const options = (members.data?.results ?? [])
        .filter(({ role, user }) => role !== "viewer" && (isManager || user === access.userId))
        .map(({ user_detail }) => user_detail);
    if (current && !options.some((user) => user.id === current.id)) options.unshift(current);

    return { options, isLocked: !isManager && current !== null && current.id !== access.userId };
}
