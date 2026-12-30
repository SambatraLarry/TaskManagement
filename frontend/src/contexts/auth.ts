import { createContext, useContext } from "react";
import type { Me } from "../types";

interface AuthValue {
    user: Me | undefined;
    isLoading: boolean;
    error: Error | null;
    retry: () => void;
    login: (email: string, password: string) => Promise<void>;
    logout: () => void;
}

export const AuthContext = createContext<AuthValue | null>(null);

export function useAuth() {
    const value = useContext(AuthContext);
    if (!value) throw new Error("useAuth doit être utilisé dans AuthProvider.");
    return value;
}

export function useCurrentUser() {
    const { user } = useAuth();
    if (!user) throw new Error("Aucun utilisateur connecté.");
    return user;
}
