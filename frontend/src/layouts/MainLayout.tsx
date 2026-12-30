import { Outlet, useLocation } from "react-router-dom";
import Navbar from "../components/Navbar/Navbar";
import ErrorBoundary from "../components/ui/ErrorBoundary";

export default function MainLayout() {
    const { pathname } = useLocation();
    return (
        <div className="app-layout">
            <Navbar />
            <main className="main-content">
                <ErrorBoundary resetKey={pathname}>
                    <Outlet />
                </ErrorBoundary>
            </main>
        </div>
    );
}
