export type ProjectStatus = "active" | "archived";
export type Role = "owner" | "manager" | "member" | "viewer";
export type TaskType = "task" | "bug" | "feature" | "improvement";
export type TaskStatus = "todo" | "in_progress" | "in_review" | "done" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type ActivityAction =
    | "created"
    | "updated"
    | "status_changed"
    | "assigned"
    | "commented"
    | "attachment_added"
    | "attachment_deleted";

export interface UserSummary {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    full_name: string;
    job_title: string;
    avatar: string | null;
}

// Les champs optionnels ne sont renvoyés qu'aux administrateurs.
export interface User extends UserSummary {
    is_active?: boolean;
    is_staff?: boolean;
    date_joined?: string;
    last_login?: string | null;
}

export interface Me extends UserSummary {
    is_staff: boolean;
    date_joined: string;
}

export interface Project {
    id: number;
    name: string;
    key: string;
    description: string;
    color: string;
    status: ProjectStatus;
    start_date: string | null;
    end_date: string | null;
    owner: UserSummary;
    my_role: Role | null;
    members_count: number;
    open_tasks_count: number;
    created_at: string;
    updated_at: string;
}

export interface Membership {
    id: number;
    user: number;
    user_detail: UserSummary;
    role: Role;
    joined_at: string;
}

export interface Label {
    id: number;
    name: string;
    color: string;
}

export interface Task {
    id: number;
    reference: string;
    project: number;
    number: number;
    title: string;
    description: string;
    type: TaskType;
    status: TaskStatus;
    priority: TaskPriority;
    parent: number | null;
    assignee: number | null;
    assignee_detail: UserSummary | null;
    reporter: UserSummary | null;
    labels: number[];
    labels_detail: Label[];
    start_date: string | null;
    due_date: string | null;
    estimated_hours: string | null;
    position: number;
    completed_at: string | null;
    subtasks_count: number;
    comments_count: number;
    created_at: string;
    updated_at: string;
}

export interface Comment {
    id: number;
    author: UserSummary | null;
    content: string;
    is_edited: boolean;
    created_at: string;
    updated_at: string;
}

export interface Attachment {
    id: number;
    file: string;
    original_name: string;
    size: number;
    content_type: string;
    uploaded_by: UserSummary | null;
    created_at: string;
}

export interface Activity {
    id: number;
    actor: UserSummary | null;
    action: ActivityAction;
    field: string | null;
    old_value: string | null;
    new_value: string | null;
    created_at: string;
}

export interface ProjectActivity extends Activity {
    task: { id: number; reference: string; title: string; project: number; color: string };
}

export interface Dashboard {
    tasks_by_status: Record<TaskStatus, number>;
    overdue: number;
    due_soon: number;
    active_projects: number;
}

export interface Page<T> {
    count: number;
    next: number | null;
    results: T[];
}

export interface PageParams {
    page?: number;
    page_size?: number;
    search?: string;
}

export interface ProjectParams extends PageParams {
    status?: ProjectStatus;
    ordering?: string;
}

export interface TaskParams extends PageParams {
    project?: number;
    status?: TaskStatus[];
    priority?: TaskPriority[];
    type?: TaskType[];
    assignee?: string;
    label?: number;
    parent?: string;
    due_before?: string;
    due_after?: string;
    overdue?: boolean;
    ordering?: string;
}

export interface UserParams extends PageParams {
    is_active?: boolean;
}

export interface ActivityParams extends PageParams {
    project?: number;
    actor?: number;
    action?: ActivityAction;
}

export type ProjectInput = Pick<
    Project,
    "name" | "key" | "description" | "color" | "start_date" | "end_date"
>;

export type LabelInput = Omit<Label, "id">;

export type TaskInput = Pick<
    Task,
    | "title"
    | "description"
    | "type"
    | "status"
    | "priority"
    | "parent"
    | "assignee"
    | "labels"
    | "start_date"
    | "due_date"
    | "estimated_hours"
>;

export interface ProfileInput {
    first_name: string;
    last_name: string;
    job_title: string;
    avatar?: File | null;
}

export interface UserInput {
    email: string;
    first_name: string;
    last_name: string;
    job_title: string;
    is_staff: boolean;
    is_active: boolean;
    password?: string;
}
