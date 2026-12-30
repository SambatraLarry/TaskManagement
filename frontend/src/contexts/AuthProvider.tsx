import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import * as api from "../services/api";
import { SESSION_EXPIRED } from "../services/client";
import { AuthContext } from "./auth";

export default function AuthProvider({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    const [hasSession, setHasSession] = useState(api.hasSession);
    const me = useQuery({ queryKey: ["me"], queryFn: api.getMe, enabled: hasSession });

    useEffect(() => {
        const closeSession = () => {
            setHasSession(false);
            queryClient.clear();
        };
        window.addEventListener(SESSION_EXPIRED, closeSession);
        return () => window.removeEventListener(SESSION_EXPIRED, closeSession);
    }, [queryClient]);

    const login = async (email: string, password: string) => {
        await api.login(email, password);
        queryClient.setQueryData(["me"], await api.getMe());
        setHasSession(true);
    };

    const logout = () => {
        api.logout();
        setHasSession(false);
        queryClient.clear();
    };

    const user = hasSession ? me.data : undefined;
    const error = hasSession && !user ? me.error : null;
    const isLoading = hasSession && (me.isPending || (me.isFetching && !user));

    return (
        <AuthContext value={{ user, isLoading, error, retry: () => void me.refetch(), login, logout }}>
            {children}
        </AuthContext>
    );
}
