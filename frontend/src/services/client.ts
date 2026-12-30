const API_URL = "/api";
const ACCESS_KEY = "tm-access";
const REFRESH_KEY = "tm-refresh";

export const SESSION_EXPIRED = "tm-session-expired";

export class ApiError extends Error {
    status: number;
    fields: Record<string, string>;

    constructor(status: number, message: string, fields: Record<string, string> = {}) {
        super(message);
        this.status = status;
        this.fields = fields;
    }
}

export interface Tokens {
    access: string;
    refresh: string;
}

export const getRefreshToken = () => localStorage.getItem(REFRESH_KEY);

export function saveTokens({ access, refresh }: Tokens) {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

interface Options {
    params?: object;
    body?: object;
    isPublic?: boolean;
}

function toQuery(params: object = {}) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(params)) {
        for (const item of [value].flat()) {
            if (item !== undefined && item !== null && item !== "") query.append(name, String(item));
        }
    }
    return query.size > 0 ? `?${query}` : "";
}

async function send(method: Method, path: string, { params, body, isPublic }: Options) {
    const headers = new Headers();
    const access = localStorage.getItem(ACCESS_KEY);
    if (access && !isPublic) headers.set("Authorization", `Bearer ${access}`);
    // Pour un FormData, le navigateur définit lui-même le Content-Type.
    const isForm = body instanceof FormData;
    if (body && !isForm) headers.set("Content-Type", "application/json");

    try {
        return await fetch(`${API_URL}${path}${toQuery(params)}`, {
            method,
            headers,
            body: isForm ? body : body && JSON.stringify(body),
        });
    } catch {
        throw new Error("Serveur injoignable. Vérifiez votre connexion.");
    }
}

// Django renvoie { detail }, { champ: [messages] } ou [messages].
async function toError(response: Response) {
    const data: unknown = await response.json().catch(() => null);
    // Quand Django est arrêté, le proxy renvoie une erreur 5xx sans contenu HTML.
    const isUnreachable =
        response.status >= 500 && data === null && !response.headers.get("Content-Type")?.includes("html");
    const fallback = isUnreachable
        ? "Le serveur ne répond pas. Réessayez dans un instant."
        : "Une erreur est survenue. Réessayez.";
    if (response.status === 404) return new ApiError(404, "Élément introuvable.");
    if (data === null || typeof data !== "object") return new ApiError(response.status, fallback);

    const fields: Record<string, string> = {};
    for (const [name, value] of Object.entries(data)) {
        fields[name] = String([value].flat()[0]);
    }
    const message = Object.values(fields)[0] ?? fallback;
    const isFieldError =
        response.status === 400 &&
        !Array.isArray(data) &&
        !("detail" in data) &&
        !("non_field_errors" in data);
    return new ApiError(response.status, message, isFieldError ? fields : {});
}

// Le verrou garantit un seul renouvellement, même avec plusieurs onglets ouverts.
function refreshTokens(rejectedAccess: string | null) {
    return navigator.locks.request("tm-refresh", async () => {
        if (localStorage.getItem(ACCESS_KEY) !== rejectedAccess) return;
        const refresh = getRefreshToken();
        if (!refresh) {
            // L'utilisateur s'est déconnecté dans un autre onglet.
            window.dispatchEvent(new Event(SESSION_EXPIRED));
            return;
        }
        const response = await send("POST", "/auth/token/refresh/", {
            body: { refresh },
            isPublic: true,
        });
        if (response.ok) {
            saveTokens(await response.json());
        } else if (response.status === 401) {
            clearTokens();
            window.dispatchEvent(new Event(SESSION_EXPIRED));
        } else {
            throw await toError(response);
        }
    });
}

export async function request<T = void>(
    method: Method,
    path: string,
    options: Options = {},
): Promise<T> {
    const access = localStorage.getItem(ACCESS_KEY);
    let response = await send(method, path, options);
    if (response.status === 401 && !options.isPublic) {
        await refreshTokens(access);
        if (getRefreshToken()) response = await send(method, path, options);
    }
    if (!response.ok) throw await toError(response);
    return response.status === 204 ? (undefined as T) : response.json();
}
