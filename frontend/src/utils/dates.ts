const pad = (value: number) => String(value).padStart(2, "0");

export function toISODate(date: Date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Midi évite les décalages d'un jour dus au fuseau et à l'heure d'été.
export function parseDate(value: string) {
    return new Date(`${value}T12:00:00`);
}

export function daysFromNow(days: number) {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + days);
    return date;
}

export const isoDay = (days: number) => toISODate(daysFromNow(days));

export const today = () => isoDay(0);

export function formatDate(value: string, withYear = false) {
    return parseDate(value).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
        year: withYear ? "numeric" : undefined,
    });
}

export function lateness(value: string) {
    const days = Math.round((daysFromNow(0).getTime() - parseDate(value).getTime()) / 86_400_000);
    return `En retard de ${days} ${days > 1 ? "jours" : "jour"}`;
}

export function formatDateTime(value: string) {
    return new Date(value).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
}

export function timeAgo(value: string) {
    const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
    const formatter = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });
    if (minutes < 1) return "à l'instant";
    if (minutes < 60) return formatter.format(-minutes, "minute");
    if (minutes < 1440) return formatter.format(-Math.round(minutes / 60), "hour");
    return formatter.format(-Math.round(minutes / 1440), "day");
}
