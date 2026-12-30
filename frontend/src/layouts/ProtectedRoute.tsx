import { Navigate, Outlet, useLocation } from "react-router-dom";
import Logo from "../components/ui/Logo";
import { ErrorState, Loading } from "../components/ui/States";
import { useAuth } from "../contexts/auth";

export default function ProtectedRoute() {
    const { user, isLoading, error, retry, logout } = useAuth();
    const location = useLocation();

    if (isLoading) return <div className="page"><Loading /></div>;
    if (error) {
        return (
            <main className="page flex min-h-dvh flex-col items-center justify-center">
                <Logo />
                <ErrorState error={error} onRetry={retry} />
                <button type="button" className="link text-sm" onClick={logout}>Se déconnecter</button>
            </main>
        );
    }
    if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
    return <Outlet />;
}
