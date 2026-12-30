import { useOutletContext } from "react-router-dom";
import type { Access } from "../services/permissions";
import type { Project } from "../types";

export interface ProjectContext {
    project: Project;
    access: Access;
    isArchived: boolean;
}

export const useProjectContext = () => useOutletContext<ProjectContext>();
