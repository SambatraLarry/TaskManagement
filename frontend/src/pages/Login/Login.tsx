import { useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import Field from "../../components/ui/Field";
import Icon from "../../components/ui/Icon";
import PasswordInput from "../../components/ui/PasswordInput";
import { Loading } from "../../components/ui/States";
import { useAuth } from "../../contexts/auth";
import { usePageTitle } from "../../hooks/usePageTitle";

export default function Login() {
    usePageTitle("Connexion");
    const { user, isLoading, login } = useAuth();
    const location = useLocation();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isPending, setIsPending] = useState(false);

    if (isLoading) return <div className="page"><Loading /></div>;
    if (user) return <Navigate to={location.state?.from ?? "/dashboard"} replace />;

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError("");
        setIsPending(true);
        try {
            await login(email, password);
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Connexion impossible.");
        }
        setIsPending(false);
    };

    return (
        <main className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-cols-[1fr_1.15fr] md:grid-rows-1">
            <section className="flex flex-col justify-between gap-6 bg-primary p-6 text-white md:p-12">
                <p className="flex items-center gap-4 text-xl font-bold">
                    <Icon name="list-check" className="text-4xl md:text-6xl" />
                    TaskManagement
                </p>
                <p className="hidden max-w-md text-3xl leading-tight font-bold text-balance md:block lg:text-4xl">
                    Vos projets et vos échéances au même endroit
                </p>
            </section>
            <section className="flex items-center justify-center bg-surface px-6 py-10">
                <form onSubmit={handleSubmit} className="flex w-full max-w-sm flex-col gap-4">
                    <h1 className="page-title mb-2">Connexion</h1>
                    {error && (
                        <p role="alert" className="rounded-button bg-subtle px-4 py-3 text-sm text-alert">
                            {error}
                        </p>
                    )}
                    <Field label="Email">
                        <input
                            type="email"
                            name="email"
                            autoComplete="username"
                            required
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            className="field"
                        />
                    </Field>
                    <Field label="Mot de passe">
                        <PasswordInput
                            name="password"
                            aria-label="Mot de passe"
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                        />
                    </Field>
                    <button type="submit" className="btn btn-primary" disabled={isPending}>
                        Se connecter
                    </button>
                    <p className="text-sm text-muted">
                        Mot de passe oublié ? Demandez à un administrateur de le remplacer.
                    </p>
                </form>
            </section>
        </main>
    );
}
