import * as api from "../services/api";
import type { Task, TaskStatus } from "../types";
import { useColumn, type BoardFilters } from "./queries";

export type Columns = Record<TaskStatus, Task[]>;

export async function fetchWholeColumn(project: number, status: TaskStatus) {
    const tasks: Task[] = [];
    let page: number | null = 1;
    while (page !== null) {
        const data: Awaited<ReturnType<typeof api.listTasks>> = await api.listTasks({
            project,
            status: [status],
            page,
            page_size: 100,
        });
        tasks.push(...data.results);
        page = data.next;
    }
    return tasks;
}

export function useBoard(projectId: number, filters: BoardFilters) {
    const queries = {
        todo: useColumn(projectId, "todo", filters),
        in_progress: useColumn(projectId, "in_progress", filters),
        in_review: useColumn(projectId, "in_review", filters),
        done: useColumn(projectId, "done", filters),
        cancelled: useColumn(projectId, "cancelled", filters),
    };
    const all = Object.values(queries);
    const tasksOf = (status: TaskStatus) =>
        queries[status].data?.pages.flatMap((page) => page.results) ?? [];

    const columns: Columns = {
        todo: tasksOf("todo"),
        in_progress: tasksOf("in_progress"),
        in_review: tasksOf("in_review"),
        done: tasksOf("done"),
        cancelled: tasksOf("cancelled"),
    };

    return {
        queries,
        columns,
        isPending: all.some((query) => query.isPending),
        error: all.find((query) => query.error)?.error ?? null,
        refetch: () => Promise.all(all.map((query) => query.refetch())),
    };
}
