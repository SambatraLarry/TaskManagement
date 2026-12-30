import { useEffect, useState, type ReactNode } from "react";
import { ThemeContext, type Theme } from "./theme";

const STORAGE_KEY = "tm-theme";

function readTheme(): Theme {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : "system";
}

export default function ThemeProvider({ children }: { children: ReactNode }) {
    const [theme, setTheme] = useState(readTheme);

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, theme);
        const media = window.matchMedia("(prefers-color-scheme: dark)");
        const apply = () => {
            const dark = theme === "dark" || (theme === "system" && media.matches);
            document.documentElement.classList.toggle("dark", dark);
        };
        apply();
        media.addEventListener("change", apply);
        return () => media.removeEventListener("change", apply);
    }, [theme]);

    return <ThemeContext value={{ theme, setTheme }}>{children}</ThemeContext>;
}
