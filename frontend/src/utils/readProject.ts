import type { ProjectInput } from "../types";

export function readProject(form: HTMLFormElement): ProjectInput {
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    return {
        name: text("name"),
        key: text("key"),
        description: text("description"),
        color: text("color"),
        start_date: text("start_date") || null,
        end_date: text("end_date") || null,
    };
}
