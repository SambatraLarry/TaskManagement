import type { Role } from "../types";

const RANK: Record<Role, number> = { viewer: 0, member: 1, manager: 2, owner: 3 };

export interface Access {
    userId: number;
    isStaff: boolean;
    role: Role | null;
}

interface TaskOwnership {
    assignee: number | null;
    reporter: { id: number } | null;
}

export function hasRole(access: Access, minRole: Role) {
    return access.isStaff || (access.role !== null && RANK[access.role] >= RANK[minRole]);
}

export function canEditTask(access: Access, task: TaskOwnership) {
    if (hasRole(access, "manager")) return true;
    return (
        hasRole(access, "member") &&
        (task.assignee === access.userId || task.reporter?.id === access.userId)
    );
}

export function canDeleteTask(access: Access, task: TaskOwnership) {
    if (hasRole(access, "manager")) return true;
    return hasRole(access, "member") && task.reporter?.id === access.userId;
}

export function manageableRoles(access: Access): Role[] {
    if (hasRole(access, "owner")) return ["manager", "member", "viewer"];
    if (hasRole(access, "manager")) return ["member", "viewer"];
    return [];
}
