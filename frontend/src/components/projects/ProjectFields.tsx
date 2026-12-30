import type { Project } from "../../types";
import Field from "../ui/Field";

interface Props {
    project?: Project;
    errors: Record<string, string>;
}

export default function ProjectFields({ project, errors }: Props) {
    return (
        <>
            <Field label="Nom" error={errors.name}>
                <input name="name" required maxLength={150} defaultValue={project?.name} className="field" />
            </Field>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
                <Field
                    label="Clé"
                    error={errors.key}
                    hint={project ? "La modifier change toutes les références des tâches." : "Préfixe des tâches, par exemple TM pour TM-12."}
                >
                    <input name="key" required maxLength={10} defaultValue={project?.key} className="field uppercase" />
                </Field>
                <Field label="Couleur">
                    <input type="color" name="color" defaultValue={project?.color ?? "#3B82F6"} className="h-11 w-16 rounded-button border bg-surface p-1" />
                </Field>
            </div>
            <Field label="Description">
                <textarea name="description" rows={3} defaultValue={project?.description} className="field" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Début">
                    <input type="date" name="start_date" defaultValue={project?.start_date ?? ""} className="field" />
                </Field>
                <Field label="Fin" error={errors.end_date}>
                    <input type="date" name="end_date" defaultValue={project?.end_date ?? ""} className="field" />
                </Field>
            </div>
        </>
    );
}
