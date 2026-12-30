import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import * as api from "../services/api";
import type {
    ActivityParams,
    PageParams,
    ProjectParams,
    Role,
    TaskParams,
    TaskStatus,
    UserParams,
} from "../types";

export const boardKey = (projectId: number) => ["tasks", "board", projectId];

export const useDashboard = () => useQuery({ queryKey: ["dashboard"], queryFn: api.getDashboard });

export const useProjects = (params: ProjectParams = {}) =>
    useQuery({
        queryKey: ["projects", params],
        queryFn: () => api.listProjects(params),
        placeholderData: keepPreviousData,
    });

export const useProject = (id: number) =>
    useQuery({ queryKey: ["project", id], queryFn: () => api.getProject(id) });

export const useMembers = (projectId: number, params: PageParams & { role?: Role } = {}) =>
    useQuery({
        queryKey: ["members", projectId, params],
        queryFn: () => api.listMembers(projectId, params),
        placeholderData: keepPreviousData,
    });

export const useLabels = (projectId: number) =>
    useQuery({ queryKey: ["labels", projectId], queryFn: () => api.listLabels(projectId) });

export const useTasks = (params: TaskParams) =>
    useQuery({
        queryKey: ["tasks", "list", params],
        queryFn: () => api.listTasks(params),
        placeholderData: keepPreviousData,
    });

export const useTask = (id: number) =>
    useQuery({ queryKey: ["tasks", "detail", id], queryFn: () => api.getTask(id) });

export type BoardFilters = Pick<TaskParams, "assignee" | "overdue">;

export const useColumn = (project: number, status: TaskStatus, filters: BoardFilters) =>
    useInfiniteQuery({
        queryKey: [...boardKey(project), status, filters],
        queryFn: ({ pageParam }) =>
            api.listTasks({ project, status: [status], parent: "none", ...filters, page: pageParam, page_size: 50 }),
        initialPageParam: 1,
        getNextPageParam: (lastPage) => lastPage.next,
        placeholderData: keepPreviousData,
    });

export const useComments = (taskId: number) =>
    useQuery({ queryKey: ["comments", taskId], queryFn: () => api.listComments(taskId) });

export const useAttachments = (taskId: number) =>
    useQuery({ queryKey: ["attachments", taskId], queryFn: () => api.listAttachments(taskId) });

export const useTaskActivity = (taskId: number) =>
    useQuery({ queryKey: ["activity", "task", taskId], queryFn: () => api.listTaskActivity(taskId) });

export const useActivity = (params: ActivityParams) =>
    useQuery({
        queryKey: ["activity", "all", params],
        queryFn: () => api.listActivity(params),
        placeholderData: keepPreviousData,
    });

export const useUsers = (params: UserParams = {}) =>
    useQuery({
        queryKey: ["users", params],
        queryFn: () => api.listUsers(params),
        placeholderData: keepPreviousData,
    });
