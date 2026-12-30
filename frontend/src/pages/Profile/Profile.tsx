import { useState } from "react";
import Avatar from "../../components/ui/Avatar";
import Field from "../../components/ui/Field";
import FormError from "../../components/ui/FormError";
import Icon from "../../components/ui/Icon";
import PasswordInput from "../../components/ui/PasswordInput";
import { useAuth, useCurrentUser } from "../../contexts/auth";
import { useTheme, type Theme } from "../../contexts/theme";
import { fieldErrors, useApiMutation } from "../../hooks/useApiMutation";
import { usePageTitle } from "../../hooks/usePageTitle";
import * as api from "../../services/api";

export default function Profile() {
    usePageTitle("Mon profil");
    const { logout } = useAuth();
    const user = useCurrentUser();
    const [isMismatch, setIsMismatch] = useState(false);
    const { theme, setTheme } = useTheme();
    const update = useApiMutation(api.updateMe, { success: "Profil enregistré" });
    const changePassword = useApiMutation(api.changePassword, { success: "Mot de passe modifié", showsFieldErrors: true });
    const passwordErrors = fieldErrors(changePassword.error);
    const { first_name, last_name, job_title } = user;

    return (
        <div className="page">
            <h1 className="page-title mb-6">Mon profil</h1>
            <div className="grid gap-12 lg:grid-cols-2">
                <form
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        const text = (name: string) => String(data.get(name)).trim();
                        update.mutate({ first_name: text("first_name"), last_name: text("last_name"), job_title: text("job_title") });
                    }}
                >
                    <div className="flex flex-wrap items-center gap-3">
                        <Avatar user={user} size={72} />
                        <label className="btn cursor-pointer focus-within:outline-2 focus-within:outline-accent">
                            Changer la photo
                            <input
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                onChange={(event) => {
                                    const avatar = event.target.files?.[0];
                                    if (avatar) update.mutate({ first_name, last_name, job_title, avatar });
                                    event.target.value = "";
                                }}
                            />
                        </label>
                        {user.avatar && (
                            <button type="button" className="btn" onClick={() => update.mutate({ first_name, last_name, job_title, avatar: null })}>
                                Retirer la photo
                            </button>
                        )}
                    </div>
                    <Field label="Prénom"><input name="first_name" maxLength={150} defaultValue={first_name} className="field" /></Field>
                    <Field label="Nom"><input name="last_name" maxLength={150} defaultValue={last_name} className="field" /></Field>
                    <Field label="Poste"><input name="job_title" maxLength={100} defaultValue={job_title} className="field" /></Field>
                    <Field label="Email" hint="Seul un administrateur peut modifier cette adresse.">
                        <input value={user.email} disabled className="field" />
                    </Field>
                    <button type="submit" className="btn btn-primary self-start" disabled={update.isPending}>Enregistrer</button>
                </form>
                <div className="flex flex-col gap-10">
                    <form
                        className="flex flex-col gap-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const form = event.currentTarget;
                            const data = new FormData(form);
                            const isDifferent = data.get("new_password") !== data.get("confirmation");
                            setIsMismatch(isDifferent);
                            if (isDifferent) return;
                            changePassword.mutate(
                                { old_password: String(data.get("old_password")), new_password: String(data.get("new_password")) },
                                { onSuccess: () => form.reset() },
                            );
                        }}
                    >
                        <h2 className="font-semibold">Mot de passe</h2>
                        <Field label="Mot de passe actuel" error={passwordErrors.old_password}>
                            <PasswordInput name="old_password" aria-label="Mot de passe actuel" autoComplete="current-password" required />
                        </Field>
                        <Field label="Nouveau mot de passe" error={passwordErrors.new_password} hint="8 caractères minimum, pas uniquement des chiffres.">
                            <PasswordInput name="new_password" aria-label="Nouveau mot de passe" autoComplete="new-password" required />
                        </Field>
                        <Field label="Confirmer le nouveau mot de passe" error={isMismatch ? "Les deux mots de passe sont différents." : undefined}>
                            <PasswordInput name="confirmation" aria-label="Confirmer le nouveau mot de passe" autoComplete="new-password" required />
                        </Field>
                        <FormError error={changePassword.error} fields={["old_password", "new_password"]} />
                        <button type="submit" className="btn self-start" disabled={changePassword.isPending}>Changer le mot de passe</button>
                    </form>
                    <section>
                        <h2 className="mb-4 font-semibold">Apparence</h2>
                        <Field label="Thème">
                            <select value={theme} onChange={(event) => setTheme(event.target.value as Theme)} className="field">
                                <option value="system">Comme le système</option>
                                <option value="light">Clair</option>
                                <option value="dark">Sombre</option>
                            </select>
                        </Field>
                    </section>
                    <button type="button" className="btn self-start" onClick={logout}>
                        <Icon name="right-from-bracket" /> Déconnexion
                    </button>
                </div>
            </div>
        </div>
    );
}
