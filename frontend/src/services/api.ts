import type {
    Activity,
    ActivityParams,
    Attachment,
    Comment,
    Dashboard,
    Label,
    LabelInput,
    Me,
    Membership,
    Page,
    PageParams,
    ProfileInput,
    Project,
    ProjectActivity,
    ProjectInput,
    ProjectParams,
    Role,
    Task,
    TaskInput,
    TaskParams,
    TaskStatus,
    User,
    UserInput,
    UserParams,
} from "../types";
import { ApiError, clearTokens, getRefreshToken, request, saveTokens, type Tokens } from "./client";

export { ApiError };

export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;

const ALL = { page_size: 100 };

// Django renvoie l'adresse de la page suivante, les écrans attendent son numéro.
async function list<T>(path: string, params: PageParams = {}): Promise<Page<T>> {
    const data = await request<{ count: number; next: string | null; results: T[] }>("GET", path, { params });
    return { ...data, next: data.next ? (params.page ?? 1) + 1 : null };
}

// Authentification

export const hasSession = () => getRefreshToken() !== null;

export async function login(email: string, password: string) {
    const body = { email, password };
    try {
        saveTokens(await request<Tokens>("POST", "/auth/token/", { body, isPublic: true }));
    } catch (error) {
        // Django renvoie ce message en anglais.
        if (error instanceof ApiError && error.status === 401) {
            throw new ApiError(401, "Email ou mot de passe incorrect.");
        }
        throw error;
    }
}

export function logout() {
    const refresh = getRefreshToken();
    clearTokens();
    if (!refresh) return;
    // La session locale est déjà fermée : un échec ici ne bloque pas l'utilisateur.
    request("POST", "/auth/logout/", { body: { refresh }, isPublic: true }).catch(() => {});
}

export const getMe = () => request<Me>("GET", "/auth/me/");

export function updateMe({ avatar, ...fields }: ProfileInput) {
    if (!avatar) {
        const body = avatar === null ? { ...fields, avatar } : fields;
        return request<Me>("PATCH", "/auth/me/", { body });
    }
    const body = new FormData();
    Object.entries(fields).forEach(([name, value]) => body.append(name, value));
    body.append("avatar", avatar);
    return request<Me>("PATCH", "/auth/me/", { body });
}

export const changePassword = (body: { old_password: string; new_password: string }) =>
    request("POST", "/auth/me/password/", { body });

// Utilisateurs

export const listUsers = (params: UserParams = {}) => list<User>("/users/", params);

export const createUser = (body: UserInput) => request<User>("POST", "/users/", { body });

export const updateUser = ({ id, ...body }: Partial<UserInput> & { id: number }) =>
    request<User>("PATCH", `/users/${id}/`, { body });

export const deactivateUser = (id: number) => request("DELETE", `/users/${id}/`);

// Projets

export const listProjects = (params: ProjectParams = {}) => list<Project>("/projects/", params);

export const getProject = (id: number) => request<Project>("GET", `/projects/${id}/`);

export const createProject = (body: ProjectInput) => request<Project>("POST", "/projects/", { body });

export const updateProject = ({ id, ...body }: Partial<ProjectInput> & { id: number }) =>
    request<Project>("PATCH", `/projects/${id}/`, { body });

export const deleteProject = (id: number) => request("DELETE", `/projects/${id}/`);

export const archiveProject = (id: number) => request<Project>("POST", `/projects/${id}/archive/`);

export const unarchiveProject = (id: number) => request<Project>("POST", `/projects/${id}/unarchive/`);

export const transferOwnership = ({ id, user }: { id: number; user: number }) =>
    request<Project>("POST", `/projects/${id}/transfer-ownership/`, { body: { user } });

export const leaveProject = (id: number) => request("POST", `/projects/${id}/leave/`);

// Membres

export const listMembers = (project: number, params: PageParams & { role?: Role } = {}) =>
    list<Membership>(`/projects/${project}/members/`, params);

export const addMember = ({ project, ...body }: { project: number; user: number; role: Role }) =>
    request<Membership>("POST", `/projects/${project}/members/`, { body });

export const updateMember = ({ project, id, role }: { project: number; id: number; role: Role }) =>
    request<Membership>("PATCH", `/projects/${project}/members/${id}/`, { body: { role } });

export const removeMember = ({ project, id }: { project: number; id: number }) =>
    request("DELETE", `/projects/${project}/members/${id}/`);

// Étiquettes

export const listLabels = (project: number) => list<Label>(`/projects/${project}/labels/`, ALL);

export const createLabel = ({ project, ...body }: LabelInput & { project: number }) =>
    request<Label>("POST", `/projects/${project}/labels/`, { body });

export const updateLabel = ({ project, id, ...body }: LabelInput & { project: number; id: number }) =>
    request<Label>("PATCH", `/projects/${project}/labels/${id}/`, { body });

export const deleteLabel = ({ project, id }: { project: number; id: number }) =>
    request("DELETE", `/projects/${project}/labels/${id}/`);

// Tâches

export const listTasks = (params: TaskParams = {}) => list<Task>("/tasks/", params);

export const getTask = (id: number) => request<Task>("GET", `/tasks/${id}/`);

export const createTask = (body: TaskInput & { project: number }) =>
    request<Task>("POST", "/tasks/", { body });

export const updateTask = ({ id, ...body }: Partial<TaskInput> & { id: number }) =>
    request<Task>("PATCH", `/tasks/${id}/`, { body });

export const moveTask = ({ id, ...body }: { id: number; status: TaskStatus; position: number }) =>
    request<Task>("POST", `/tasks/${id}/move/`, { body });

export const deleteTask = (id: number) => request("DELETE", `/tasks/${id}/`);

// Commentaires et pièces jointes

export const listComments = (task: number) => list<Comment>(`/tasks/${task}/comments/`, ALL);

export const createComment = ({ task, content }: { task: number; content: string }) =>
    request<Comment>("POST", `/tasks/${task}/comments/`, { body: { content } });

export const updateComment = ({ task, id, content }: { task: number; id: number; content: string }) =>
    request<Comment>("PATCH", `/tasks/${task}/comments/${id}/`, { body: { content } });

export const deleteComment = ({ task, id }: { task: number; id: number }) =>
    request("DELETE", `/tasks/${task}/comments/${id}/`);

export const listAttachments = (task: number) => list<Attachment>(`/tasks/${task}/attachments/`, ALL);

export function createAttachment({ task, file }: { task: number; file: File }) {
    const body = new FormData();
    body.append("file", file);
    return request<Attachment>("POST", `/tasks/${task}/attachments/`, { body });
}

export const deleteAttachment = ({ task, id }: { task: number; id: number }) =>
    request("DELETE", `/tasks/${task}/attachments/${id}/`);

// Activité et tableau de bord

export const listTaskActivity = (task: number) => list<Activity>(`/tasks/${task}/activity/`);

export const listActivity = (params: ActivityParams = {}) => list<ProjectActivity>("/activity/", params);

export const getDashboard = () => request<Dashboard>("GET", "/dashboard/");
