import { fieldErrors } from "../../hooks/useApiMutation";

interface Props {
    error: Error | null;
    // Champs qui affichent déjà leur propre erreur dans le formulaire.
    fields: string[];
}

export default function FormError({ error, fields }: Props) {
    if (!error) return null;
    const errors = Object.entries(fieldErrors(error));
    const messages =
        errors.length === 0
            ? [error.message]
            : errors.filter(([name]) => !fields.includes(name)).map(([, message]) => message);
    if (messages.length === 0) return null;
    return (
        <p role="alert" className="rounded-button bg-subtle px-4 py-3 text-sm font-medium text-alert">
            {messages.join(" ")}
        </p>
    );
}
